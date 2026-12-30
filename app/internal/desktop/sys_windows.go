//go:build windows

package desktop

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"syscall"
	"unsafe"
)

var (
	kernel32               = syscall.NewLazyDLL("kernel32.dll")
	user32                 = syscall.NewLazyDLL("user32.dll")
	advapi32               = syscall.NewLazyDLL("advapi32.dll")
	procGetLogicalDrives   = kernel32.NewProc("GetLogicalDrives")
	procGetDiskFreeSpaceEx = kernel32.NewProc("GetDiskFreeSpaceExW")
	procGetSystemMetrics   = user32.NewProc("GetSystemMetrics")
	procRegOpenKeyExW      = advapi32.NewProc("RegOpenKeyExW")
	procRegQueryValueExW   = advapi32.NewProc("RegQueryValueExW")
	procRegCloseKey        = advapi32.NewProc("RegCloseKey")
)

const (
	lowSpaceThresholdBytes = 1 << 30 // 1 GiB

	hkeyLocalMachine uintptr = 0x80000002
	hkeyCurrentUser  uintptr = 0x80000001
	keyRead          uintptr = 0x20019

	smXVirtualScreen  = 76
	smYVirtualScreen  = 77
	smCXVirtualScreen = 78
	smCYVirtualScreen = 79
)

func getWebView2Version() string {
	type regProbe struct {
		root uintptr
		path string
	}
	const clientID = `{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}`
	probes := []regProbe{
		{hkeyLocalMachine, `SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\` + clientID},
		{hkeyLocalMachine, `SOFTWARE\Microsoft\EdgeUpdate\Clients\` + clientID},
		{hkeyCurrentUser, `Software\Microsoft\EdgeUpdate\Clients\` + clientID},
	}
	for _, p := range probes {
		if ver := regReadString(p.root, p.path, "pv"); ver != "" && ver != "0.0.0.0" {
			return ver
		}
	}
	return ""
}

func regReadString(root uintptr, subkey, valueName string) string {
	sk, err := syscall.UTF16PtrFromString(subkey)
	if err != nil {
		return ""
	}
	vn, err := syscall.UTF16PtrFromString(valueName)
	if err != nil {
		return ""
	}
	var handle uintptr
	r1, _, _ := procRegOpenKeyExW.Call(root, uintptr(unsafe.Pointer(sk)), 0, keyRead, uintptr(unsafe.Pointer(&handle)))
	if r1 != 0 || handle == 0 {
		return ""
	}
	defer procRegCloseKey.Call(handle)

	var typ uint32
	var size uint32
	r1, _, _ = procRegQueryValueExW.Call(handle, uintptr(unsafe.Pointer(vn)), 0, uintptr(unsafe.Pointer(&typ)), 0, uintptr(unsafe.Pointer(&size)))
	if r1 != 0 || size == 0 || size > 4096 {
		return ""
	}
	buf := make([]uint16, (size+1)/2)
	r1, _, _ = procRegQueryValueExW.Call(handle, uintptr(unsafe.Pointer(vn)), 0, uintptr(unsafe.Pointer(&typ)), uintptr(unsafe.Pointer(&buf[0])), uintptr(unsafe.Pointer(&size)))
	if r1 != 0 {
		return ""
	}
	return syscall.UTF16ToString(buf)
}

func driveLetterMounted(vol string) bool {
	if len(vol) < 2 || vol[1] != ':' {
		return true // UNC or relative path
	}
	letter := strings.ToUpper(vol[:1])[0]
	if letter < 'A' || letter > 'Z' {
		return true
	}
	mask, _, _ := procGetLogicalDrives.Call()
	bit := uintptr(1) << (letter - 'A')
	return (mask & bit) != 0
}

func checkDriveHealth(label, targetPath string) DriveHealth {
	clean := filepath.Clean(targetPath)
	vol := filepath.VolumeName(clean)
	volRoot := vol
	if len(vol) == 2 && vol[1] == ':' {
		volRoot = vol + `\`
	}
	dh := DriveHealth{
		Label:  label,
		Path:   clean,
		Volume: volRoot,
	}
	if volRoot == "" || !filepath.IsAbs(clean) {
		dh.Status = "error"
		dh.Error = "path must be absolute"
		return dh
	}
	if !driveLetterMounted(vol) {
		dh.Status = "offline"
		dh.Error = "drive is not mounted"
		return dh
	}

	probePath := volRoot
	if info, err := os.Stat(clean); err == nil {
		if !info.IsDir() {
			dh.Status = "error"
			dh.Error = "path is not a directory"
			return dh
		}
		probePath = clean
	} else if !os.IsNotExist(err) {
		dh.Status = "error"
		dh.Error = err.Error()
		return dh
	} else {
		// Directory doesn't exist yet; verify volume root is accessible.
		if _, rerr := os.Stat(volRoot); rerr != nil {
			dh.Status = "offline"
			dh.Error = rerr.Error()
			return dh
		}
	}

	p16, err := syscall.UTF16PtrFromString(probePath)
	if err != nil {
		dh.Status = "error"
		dh.Error = err.Error()
		return dh
	}
	var freeAvail, totalBytes, totalFree uint64
	r1, _, callErr := procGetDiskFreeSpaceEx.Call(
		uintptr(unsafe.Pointer(p16)),
		uintptr(unsafe.Pointer(&freeAvail)),
		uintptr(unsafe.Pointer(&totalBytes)),
		uintptr(unsafe.Pointer(&totalFree)),
	)
	if r1 == 0 {
		dh.Status = "error"
		dh.Error = callErr.Error()
		return dh
	}
	dh.FreeBytes = freeAvail
	dh.TotalBytes = totalBytes

	if _, err := os.Stat(clean); os.IsNotExist(err) {
		if label == "appdata" {
			// Volume is mounted and writable; AppData subfolder simply hasn't been created yet.
			if freeAvail < lowSpaceThresholdBytes {
				dh.Status = "low-space"
			} else {
				dh.Status = "ok"
			}
			return dh
		}
		dh.Status = "offline"
		dh.Error = "directory does not exist"
		return dh
	}
	if isDirReadOnly(clean) {
		dh.Status = "read-only"
		return dh
	}
	if freeAvail < lowSpaceThresholdBytes {
		dh.Status = "low-space"
		return dh
	}
	dh.Status = "ok"
	return dh
}

func isDirReadOnly(dir string) bool {
	tmp, err := os.CreateTemp(dir, ".raya-probe-*")
	if err != nil {
		return errors.Is(err, os.ErrPermission) || strings.Contains(strings.ToLower(err.Error()), "read-only")
	}
	name := tmp.Name()
	_ = tmp.Close()
	_ = os.Remove(name)
	return false
}

func revealInExplorer(targetPath string) error {
	clean := filepath.Clean(targetPath)
	info, err := os.Stat(clean)
	if err != nil {
		return err
	}
	var cmd *exec.Cmd
	if info.IsDir() {
		cmd = exec.Command("explorer.exe", clean)
	} else {
		cmd = exec.Command("explorer.exe", fmt.Sprintf("/select,%s", clean))
	}
	if err := cmd.Start(); err != nil {
		return err
	}
	go func() { _ = cmd.Wait() }()
	return nil
}

func openFolder(dirPath string) error {
	clean := filepath.Clean(dirPath)
	if _, err := os.Stat(clean); err != nil {
		return err
	}
	cmd := exec.Command("explorer.exe", clean)
	if err := cmd.Start(); err != nil {
		return err
	}
	go func() { _ = cmd.Wait() }()
	return nil
}

func clampWindowBounds(b WindowBounds) WindowBounds {
	if b.Width < 480 {
		b.Width = 1440
	}
	if b.Height < 640 {
		b.Height = 900
	}
	vx, _, _ := procGetSystemMetrics.Call(smXVirtualScreen)
	vy, _, _ := procGetSystemMetrics.Call(smYVirtualScreen)
	vw, _, _ := procGetSystemMetrics.Call(smCXVirtualScreen)
	vh, _, _ := procGetSystemMetrics.Call(smCYVirtualScreen)
	minX := int(int32(vx))
	minY := int(int32(vy))
	virtW := int(int32(vw))
	virtH := int(int32(vh))
	if virtW <= 0 || virtH <= 0 {
		return b
	}
	if b.Width > virtW {
		b.Width = max(480, virtW)
	}
	if b.Height > virtH {
		b.Height = max(640, virtH)
	}
	// Ensure at least 120x80 of the window header remains visible on a live monitor.
	if !b.Valid || b.X+120 < minX || b.X > minX+virtW-120 || b.Y < minY || b.Y > minY+virtH-80 {
		b.X = 0
		b.Y = 0
		b.Valid = false
	}
	return b
}
