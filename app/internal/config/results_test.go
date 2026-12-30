package config

import (
	"encoding/json"
	"testing"
)

func TestFacultyResultsDefaultsAndBlankIsolation(t *testing.T) {
	i2p := NewI2PConfig()
	if len(i2p.Results) != 11 {
		t.Fatalf("expected 11 I2P faculty result boards, got %d", len(i2p.Results))
	}
	if !i2p.ResultsPresetsAdded {
		t.Fatalf("expected ResultsPresetsAdded=true on NewI2PConfig")
	}
	seen := map[string]bool{}
	accents := map[string]bool{}
	for _, b := range i2p.Results {
		if seen[b.ID] {
			t.Fatalf("duplicate faculty result ID %q", b.ID)
		}
		seen[b.ID] = true
		if b.Accent == "" || accents[b.Accent] {
			t.Fatalf("expected unique non-empty accent on %s, got %q", b.ID, b.Accent)
		}
		accents[b.Accent] = true
		if len(b.Columns) != 4 || len(b.Rows) < 6 {
			t.Fatalf("unexpected default columns/rows on %s: cols=%d rows=%d", b.ID, len(b.Columns), len(b.Rows))
		}
		winners := 0
		for _, r := range b.Rows {
			if r.Winner {
				winners++
			}
		}
		if winners < 2 {
			t.Fatalf("expected multi-winners (>=2) on %s, got %d", b.ID, winners)
		}
		if err := b.Valid(); !err {
			t.Fatalf("faculty board %s failed Valid()", b.ID)
		}
	}

	blank := NewBlankConfig()
	if len(blank.Results) != 0 {
		t.Fatalf("expected 0 result boards on Blank Studio, got %d", len(blank.Results))
	}
	if !blank.ResultsPresetsAdded {
		t.Fatalf("expected ResultsPresetsAdded=true on NewBlankConfig")
	}
	if !i2p.ResultsTeaserAdded || !blank.ResultsTeaserAdded {
		t.Fatalf("expected ResultsTeaserAdded=true on both profiles")
	}
	foundTeaser := false
	for _, s := range i2p.Slates {
		if s.Mood == "results-teaser" && s.Countdown && s.ReturnSeconds == 600 {
			foundTeaser = true
		}
	}
	if !foundTeaser {
		t.Fatalf("expected timed results-teaser slate in NewI2PConfig")
	}
	for _, s := range blank.Slates {
		if s.Mood == "results-teaser" {
			t.Fatalf("did not expect results-teaser preset inside Blank Studio")
		}
	}
}

func TestFacultyResultsMigrationAndExplicitEmpty(t *testing.T) {
	// Legacy I2P config with no "results" key should receive the 11 faculties once.
	legacy := map[string]any{
		"version": 1,
		"theme":   "dark",
		"brand":   map[string]any{"builtInBrand": "i2p"},
	}
	raw, _ := json.Marshal(legacy)
	cfg, err := DecodeConfig(raw)
	if err != nil {
		t.Fatalf("DecodeConfig legacy failed: %v", err)
	}
	if len(cfg.Results) != 11 {
		t.Fatalf("expected 11 migrated faculty boards, got %d", len(cfg.Results))
	}

	// Explicitly cleared "results": [] must remain empty (no forced re-injection).
	cleared := NewI2PConfig()
	cleared.Results = []ResultBoard{}
	cleared.ResultsPresetsAdded = true
	rawCleared, _ := json.Marshal(cleared)
	decodedCleared, err := DecodeConfig(rawCleared)
	if err != nil {
		t.Fatalf("DecodeConfig cleared failed: %v", err)
	}
	if len(decodedCleared.Results) != 0 {
		t.Fatalf("expected explicit empty results to stay empty, got %d", len(decodedCleared.Results))
	}
}

func TestFacultyResultsValidationAndCustomColumns(t *testing.T) {
	cfg := NewI2PConfig()
	cfg.Results[0].Columns = append(cfg.Results[0].Columns, ResultColumn{Key: "score", Label: "امتیاز"})
	cfg.Results[0].Rows[0].Values["score"] = "96"
	if err := cfg.Validate(); err != nil {
		t.Fatalf("custom column should be valid: %v", err)
	}

	dup := cfg.Clone()
	dup.Results[1].ID = dup.Results[0].ID
	if err := dup.Validate(); err == nil {
		t.Fatalf("expected duplicate board ID to fail Validate()")
	}

	badCol := cfg.Clone()
	badCol.Results[0].Columns = append(badCol.Results[0].Columns, ResultColumn{Key: "rank", Label: "تکراری"})
	if err := badCol.Validate(); err == nil {
		t.Fatalf("expected duplicate column key to fail Validate()")
	}

	// Untouched legacy "(نمونه)" boards should auto-upgrade to realistic multi-winner teams.
	legacySample := NewI2PConfig()
	legacySample.Results = []ResultBoard{{
		ID: "fac-test", Name: "دانشکده تست", Theme: "dark", Logo: true,
		Columns: []ResultColumn{{Key: "rank", Label: "رتبه"}, {Key: "team", Label: "تیم"}},
		Rows:    []ResultRow{{Values: map[string]string{"rank": "۱", "team": "عنوان ایده یا تیم اول (نمونه)"}}},
	}}
	rawOld, _ := json.Marshal(legacySample)
	upgraded, err := DecodeConfig(rawOld)
	if err != nil {
		t.Fatalf("DecodeConfig untouched sample failed: %v", err)
	}
	if len(upgraded.Results) != 11 || len(upgraded.Results[2].Rows) != 12 {
		t.Fatalf("expected auto-upgrade to 11 realistic boards (ECE=12), got %d boards", len(upgraded.Results))
	}

	// User-edited boards must NEVER be overwritten!
	edited := NewI2PConfig()
	edited.Results = []ResultBoard{{
		ID: "fac-user", Name: "دانشکده واقعی من", Theme: "dark", Logo: true,
		Columns: []ResultColumn{{Key: "rank", Label: "رتبه"}, {Key: "team", Label: "تیم"}},
		Rows:    []ResultRow{{Values: map[string]string{"rank": "۱", "team": "تیم واقعی خودمان"}}},
	}}
	rawEdited, _ := json.Marshal(edited)
	kept, err := DecodeConfig(rawEdited)
	if err != nil {
		t.Fatalf("DecodeConfig edited failed: %v", err)
	}
	if len(kept.Results) != 1 || kept.Results[0].Rows[0].Values["team"] != "تیم واقعی خودمان" {
		t.Fatalf("expected edited board to be preserved, got %+v", kept.Results)
	}
}
