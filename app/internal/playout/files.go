package playout

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"io"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

var MediaID = regexp.MustCompile("^[0-9a-f]{64}[.](webm|mp4|mp3|wav|m4a|ogg)$")
var AudioID = regexp.MustCompile("^[0-9a-f]{64}[.](mp3|wav|m4a|ogg)$")

func Import(root, name string, src io.Reader) (string, error) {
	dir := filepath.Join(root, "films")
	name = filepath.Base(name)
	ext := strings.ToLower(filepath.Ext(name))
	if len(name) > 400 || !MediaID.MatchString(strings.Repeat("0", 64)+ext) {
		return "", errors.New("فرمت فایل پشتیبانی نمی‌شود")
	}
	if err := os.MkdirAll(dir, 0700); err != nil {
		return "", err
	}
	f, err := os.CreateTemp(dir, "import-")
	if err != nil {
		return "", err
	}
	defer os.Remove(f.Name())
	defer f.Close()
	h := sha256.New()
	const max = int64(2 << 30)
	n, err := io.Copy(io.MultiWriter(f, h), io.LimitReader(src, max+1))
	if err != nil {
		return "", err
	}
	if n > max {
		return "", errors.New("حداکثر حجم فایل ۲ گیگابایت است")
	}
	var b [12]byte
	if _, err = f.ReadAt(b[:], 0); err != nil {
		return "", errors.New("فایل ناقص است")
	}
	valid := false
	switch ext {
	case ".webm":
		valid = string(b[:4]) == "\x1a\x45\xdf\xa3"
	case ".mp4", ".m4a":
		valid = string(b[4:8]) == "ftyp"
	case ".wav":
		valid = string(b[:4]) == "RIFF" && string(b[8:]) == "WAVE"
	case ".ogg":
		valid = string(b[:4]) == "OggS"
	case ".mp3":
		valid = string(b[:3]) == "ID3" || b[0] == 255 && b[1]&224 == 224
	}
	if !valid {
		return "", errors.New("ساختار فایل با پسوند آن مطابقت ندارد")
	}
	if err = f.Close(); err != nil {
		return "", err
	}
	id := hex.EncodeToString(h.Sum(nil)) + ext
	dst := filepath.Join(dir, id)
	if _, err = os.Stat(dst); os.IsNotExist(err) {
		if err = os.Rename(f.Name(), dst); err != nil {
			return "", err
		}
	} else if err != nil {
		return "", err
	}
	if err = os.WriteFile(dst+".txt", []byte(name), 0600); err != nil {
		return "", err
	}
	return id, nil
}
