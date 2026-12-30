package studio

import (
	"testing"

	"raya/internal/config"
)

func TestResultsFullscreenBroadcastFlow(t *testing.T) {
	dir := t.TempDir()
	ws, _, err := config.OpenWorkspace(dir)
	if err != nil {
		t.Fatalf("OpenWorkspace: %v", err)
	}
	_, _, _, err = ws.CreateProject("I2P Results Test", "", "i2p-festival")
	if err != nil {
		t.Fatalf("CreateProject: %v", err)
	}
	_, projects, _ := ws.IndexSnapshot()
	var i2pID string
	for _, p := range projects {
		if p.BuiltInBrand == "i2p" {
			i2pID = p.ID
		}
	}
	if i2pID == "" {
		t.Fatal("missing i2p project")
	}
	if _, _, _, _, err := ws.SetActiveProject(i2pID); err != nil {
		t.Fatalf("SetActiveProject: %v", err)
	}

	st, err := NewStudio(ws, "boot-results")
	if err != nil {
		t.Fatalf("NewStudio: %v", err)
	}

	// Must require confirmation for fullscreen results slate.
	ack := st.Command(Command{ID: "cmd-res-unconfirmed", Action: "show", Kind: "results", Index: 2, Confirm: false}, 1000)
	if ack.OK {
		t.Fatal("expected unconfirmed fullscreen results command to be rejected")
	}

	// Confirmed playout succeeds and carries cloned board snapshot.
	ack = st.Command(Command{ID: "cmd-res-confirmed", Action: "show", Kind: "results", Index: 2, Confirm: true}, 2000)
	if !ack.OK {
		t.Fatalf("expected confirmed results command to succeed: %s", ack.Error)
	}
	snap := st.Snapshot(false, false)
	g, ok := snap.Graphics["results"]
	if !ok || !g.Full || g.Mood != "results" || g.Board == nil {
		t.Fatalf("unexpected results graphic snapshot: %+v", g)
	}
	if g.Board.ID != "fac-ece" {
		t.Fatalf("expected index 2 to be fac-ece, got %s", g.Board.ID)
	}

	// Hide cleanly starts exit transition.
	ack = st.Command(Command{ID: "cmd-res-hide", Action: "hide", Kind: "results"}, 3000)
	if !ack.OK {
		t.Fatalf("hide results failed: %s", ack.Error)
	}
	snap2 := st.Snapshot(false, false)
	if snap2.Graphics["results"].End != 3000 {
		t.Fatalf("expected hide to stamp End=3000, got %d", snap2.Graphics["results"].End)
	}

	// Winners-only mode filters strictly to winner rows (ECE has 4 winners out of 12).
	ack = st.Command(Command{ID: "cmd-res-winners", Action: "show", Kind: "results", Mode: "winners", Index: 2, Confirm: true}, 4000)
	if !ack.OK {
		t.Fatalf("winners-only mode failed: %s", ack.Error)
	}
	snap3 := st.Snapshot(false, false)
	if got := len(snap3.Graphics["results"].Board.Rows); got != 4 {
		t.Fatalf("expected 4 winners in ECE winners-only mode, got %d", got)
	}
}
