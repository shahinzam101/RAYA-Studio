package config

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestIdempotentV1ToV2MigrationAndBackup(t *testing.T) {
	dir := t.TempDir()
	v1 := NewI2PConfig()
	v1.Presenter.Name = "مجری اصلی قدیمی"
	v1.Guests = append(v1.Guests, Guest{Name: "مهمان ویژه", Title: "استاد"})
	if err := (ConfigStore{Dir: dir}).Save(v1); err != nil {
		t.Fatal(err)
	}
	origRaw, err := os.ReadFile(filepath.Join(dir, "config.json"))
	if err != nil {
		t.Fatal(err)
	}

	// First open migrates v1 -> v2 and writes config.v1-backup.json.
	ws1, warn1, err := OpenWorkspace(dir)
	if err != nil {
		t.Fatalf("first OpenWorkspace failed: %v", err)
	}
	if warn1 != "" {
		t.Fatalf("unexpected migration warning: %s", warn1)
	}
	bakRaw, err := os.ReadFile(filepath.Join(dir, "config.v1-backup.json"))
	if err != nil {
		t.Fatalf("missing config.v1-backup.json: %v", err)
	}
	if !bytes.Equal(origRaw, bakRaw) {
		t.Fatal("config.v1-backup.json does not match original v1 config.json byte-for-byte")
	}

	activeID, projects, _ := ws1.IndexSnapshot()
	if activeID != "i2p-default" || len(projects) != 1 || projects[0].BuiltInBrand != "i2p" {
		t.Fatalf("unexpected migrated workspace: active=%s projects=%+v", activeID, projects)
	}

	// Modify migrated project and reopen workspace -> migration must be idempotent.
	_, cfg1, ver1, _, err := ws1.GetProject("i2p-default")
	if err != nil {
		t.Fatal(err)
	}
	cfg1.Presenter.Name = "مجری ویرایش‌شده"
	if _, _, err := ws1.SaveProjectConfig("i2p-default", ver1, nil, cfg1); err != nil {
		t.Fatal(err)
	}

	ws2, warn2, err := OpenWorkspace(dir)
	if err != nil || warn2 != "" {
		t.Fatalf("second OpenWorkspace failed: err=%v warn=%s", err, warn2)
	}
	_, cfg2, _, _, err := ws2.GetProject("i2p-default")
	if err != nil {
		t.Fatal(err)
	}
	if cfg2.Presenter.Name != "مجری ویرایش‌شده" {
		t.Fatalf("second OpenWorkspace re-ran v1 migration and overwrote v2 project: %+v", cfg2.Presenter)
	}
}

func TestStudioAndConfigCorruptionRecovery(t *testing.T) {
	dir := t.TempDir()
	ws, _, err := OpenWorkspace(dir)
	if err != nil {
		t.Fatal(err)
	}
	proj, _, _, err := ws.CreateProject("پروژهٔ دوم", "تست بازیابی", "blank-studio")
	if err != nil {
		t.Fatal(err)
	}
	// Trigger a second index save so studio.backup.json exists.
	newName := "پروژهٔ دوم ویرایش"
	if _, err := ws.PatchProject(proj.ID, &newName, nil, nil, false); err != nil {
		t.Fatal(err)
	}

	// 1. Corrupt studio.json -> recovers from studio.backup.json.
	if err := os.WriteFile(filepath.Join(dir, "studio.json"), []byte("{corrupt"), 0600); err != nil {
		t.Fatal(err)
	}
	wsBak, warnBak, err := OpenWorkspace(dir)
	if err != nil || warnBak == "" {
		t.Fatalf("expected backup recovery warning, err=%v warn=%q", err, warnBak)
	}
	if _, projs, _ := wsBak.IndexSnapshot(); len(projs) != 2 {
		t.Fatalf("expected 2 projects recovered from backup, got %d", len(projs))
	}

	// 2. Corrupt both studio.json and studio.backup.json -> recovers project folders cleanly.
	if err := os.WriteFile(filepath.Join(dir, "studio.json"), []byte("{corrupt"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "studio.backup.json"), []byte("{corrupt"), 0600); err != nil {
		t.Fatal(err)
	}
	wsRec, warnRec, err := OpenWorkspace(dir)
	if err != nil || warnRec == "" {
		t.Fatalf("dual studio corruption recovery failed: err=%v warn=%q", err, warnRec)
	}
	if _, projs, _ := wsRec.IndexSnapshot(); len(projs) != 2 {
		t.Fatalf("expected 2 projects recovered from projects/, got %d", len(projs))
	}

	// 3. Corrupt project config.json -> recovers from config.backup.json.
	_, cfg, ver, _, _ := wsRec.GetProject(proj.ID)
	cfg.Presenter.Name = "نسخهٔ پشتیبان معتبر"
	_, ver, err = wsRec.SaveProjectConfig(proj.ID, ver, nil, cfg)
	if err != nil {
		t.Fatal(err)
	}
	cfg.Presenter.Name = "نسخهٔ جدید"
	if _, _, err := wsRec.SaveProjectConfig(proj.ID, ver, nil, cfg); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(dir, "projects", proj.ID, "config.json"), []byte("not-json"), 0600); err != nil {
		t.Fatal(err)
	}
	_, loaded, _, warnCfg, err := wsRec.GetProject(proj.ID)
	if err != nil || warnCfg == "" || loaded.Presenter.Name != "نسخهٔ پشتیبان معتبر" {
		t.Fatalf("project config backup fallback failed: err=%v warn=%q presenter=%q", err, warnCfg, loaded.Presenter.Name)
	}

	// 4. Delete non-active project, then corrupt studio.json -> backup must NOT resurrect deleted ghost project.
	if _, err := wsRec.DeleteProject(proj.ID); err != nil {
		t.Fatalf("DeleteProject failed: %v", err)
	}
	if err := os.WriteFile(filepath.Join(dir, "studio.json"), []byte("{corrupt"), 0600); err != nil {
		t.Fatal(err)
	}
	wsAfterDel, warnDel, err := OpenWorkspace(dir)
	if err != nil || warnDel == "" {
		t.Fatalf("backup recovery after delete failed: err=%v warn=%q", err, warnDel)
	}
	if _, projs, _ := wsAfterDel.IndexSnapshot(); len(projs) != 1 {
		t.Fatalf("expected 1 project after delete+corruption recovery (no ghost entry), got %d: %+v", len(projs), projs)
	}
}

func TestPersianZWNJPathAndZipSecurity(t *testing.T) {
	base := t.TempDir()
	persianDir := filepath.Join(base, "مسیر تست\u200cرایا", "دادهٔ استودیو")
	ws, _, err := OpenWorkspace(persianDir)
	if err != nil {
		t.Fatalf("OpenWorkspace on Persian ZWNJ path failed: %v", err)
	}

	svg := []byte(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 12 12"><rect width="12" height="12" fill="#3978F6"/></svg>`)
	assetName, err := ws.SaveAsset(".svg", svg)
	if err != nil {
		t.Fatalf("SaveAsset on Persian path failed: %v", err)
	}
	proj, cfg, ver, err := ws.CreateProject("پروژهٔ تست‌رایا", "", "blank-studio")
	if err != nil {
		t.Fatal(err)
	}
	cfg.Brand.Logo = assetName
	if _, _, err := ws.SaveProjectConfig(proj.ID, ver, nil, cfg); err != nil {
		t.Fatal(err)
	}

	zipBytes, _, err := ws.ExportProjectZIP(proj.ID)
	if err != nil {
		t.Fatalf("ExportProjectZIP failed: %v", err)
	}
	impMeta, impCfg, _, err := ws.ImportProjectZIP("پروژهٔ واردشده", zipBytes, nil)
	if err != nil {
		t.Fatalf("ImportProjectZIP failed: %v", err)
	}
	if impCfg.Brand.Logo != assetName || impMeta.ID == proj.ID {
		t.Fatalf("unexpected imported project: meta=%+v logo=%s", impMeta, impCfg.Brand.Logo)
	}

	// Reject ZipSlip traversal and unexpected files inside ZIP.
	for _, badEntry := range []string{"../evil.txt", `..\..\evil.txt`, "assets/../secret.png", "random/file.txt"} {
		var buf bytes.Buffer
		zw := zip.NewWriter(&buf)
		w, _ := zw.Create(badEntry)
		_, _ = w.Write([]byte("x"))
		_ = zw.Close()
		if _, _, _, err := ws.ImportProjectZIP("bad", buf.Bytes(), nil); err == nil {
			t.Fatalf("expected error for malicious ZIP entry %q", badEntry)
		}
	}

	// Blank Studio config keeps zero I2P strings and handles styles:null cleanly.
	rawBlank, _ := json.Marshal(NewBlankConfig())
	if strings.Contains(string(rawBlank), "i2p") || strings.Contains(string(rawBlank), "urmia") {
		t.Fatal("NewBlankConfig contains I2P/Urmia references")
	}
	nullStyles, err := DecodeConfigWithBrand([]byte(`{"version":1,"brand":{"builtInBrand":"none","navy":"#161B26","orange":"#3978F6","white":"#F7F8FA","ink":"#111318","safe":64,"opacity":1},"styles":null,"slates":[]}`), "none")
	if err != nil || len(nullStyles.Styles) != len(GraphicKinds) || len(nullStyles.Slates) != 0 {
		t.Fatalf("styles:null blank decode failed: err=%v styles=%d slates=%d", err, len(nullStyles.Styles), len(nullStyles.Slates))
	}
}
