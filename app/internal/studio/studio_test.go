package studio

import (
	"errors"
	"testing"

	"raya/internal/config"
)

func TestActiveSwitchGateAndIdempotency(t *testing.T) {
	dir := t.TempDir()
	if err := (config.ConfigStore{Dir: dir}).Save(config.NewI2PConfig()); err != nil {
		t.Fatal(err)
	}
	ws, _, err := config.OpenWorkspace(dir)
	if err != nil {
		t.Fatal(err)
	}
	st, err := NewStudio(ws, "boot-a")
	if err != nil {
		t.Fatal(err)
	}

	projB, cfgB, verB, err := ws.CreateProject("پروژهٔ ب", "", "blank-studio")
	if err != nil {
		t.Fatal(err)
	}

	now := int64(1700000000000)
	// Failed precondition command must NOT be cached in s.seen.
	failPause := st.Command(Command{ID: "pause-before-start", Action: "countdown", Mode: "pause"}, now)
	if failPause.OK {
		t.Fatal("expected pause before countdown start to fail")
	}
	if res := st.Command(Command{ID: "cd-start-1", Action: "show", Kind: "countdown", Seconds: 60}, now); !res.OK {
		t.Fatal(res.Error)
	}
	// Retrying with the same ID after precondition succeeds must work.
	retryPause := st.Command(Command{ID: "pause-before-start", Action: "countdown", Mode: "pause"}, now+1000)
	if !retryPause.OK {
		t.Fatalf("transient failure was wrongly cached in seen map: %s", retryPause.Error)
	}

	// Editing Project B leaves active Project A completely untouched.
	cfgB.Presenter.Name = "مجری پروژهٔ ب"
	if _, _, err := st.SaveActiveProjectConfig(projB.ID, verB, nil, cfgB); err != nil {
		t.Fatal(err)
	}
	snapA := st.Snapshot(true, true)
	if snapA.ActiveProjectID != "i2p-default" || snapA.Config.Presenter.Name == "مجری پروژهٔ ب" || snapA.Graphics["countdown"].ID == 0 {
		t.Fatal("background save altered active live studio")
	}

	// Boot mismatch must reject command without side effects.
	if badBoot := st.Command(Command{ID: "stale-boot-clear", Boot: "old-boot", Action: "clear"}, now+2000); badBoot.OK {
		t.Fatal("expected boot mismatch error")
	}

	// Switching active project while countdown/graphics are active requires confirm + clearActive.
	if _, _, _, err := st.ActivateProject(projB.ID, false, false); !errors.Is(err, ErrActiveOutputRequiresConfirm) {
		t.Fatalf("expected ErrActiveOutputRequiresConfirm, got %v", err)
	}
	if _, _, _, err := st.ActivateProject(projB.ID, true, false); !errors.Is(err, ErrActiveOutputRequiresConfirm) {
		t.Fatalf("expected ErrActiveOutputRequiresConfirm without clearActive, got %v", err)
	}

	meta, cfgLoaded, _, err := st.ActivateProject(projB.ID, true, true)
	if err != nil {
		t.Fatalf("ActivateProject failed: %v", err)
	}
	snapB := st.Snapshot(true, true)
	if meta.ID != projB.ID || snapB.ActiveProjectID != projB.ID || len(snapB.Graphics) != 0 || snapB.Clock != nil || cfgLoaded.Presenter.Name != "مجری پروژهٔ ب" {
		t.Fatalf("ActivateProject did not atomically clear and switch: %+v", snapB)
	}

	// Verify monotonic Now() never moves backward.
	t1 := st.Now()
	t2 := st.Now()
	if t2 < t1 {
		t.Fatalf("Studio.Now moved backward: %d -> %d", t1, t2)
	}
}
