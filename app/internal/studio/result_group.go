package studio

import (
	"errors"
	"strings"

	"raya/internal/config"
)

// Filter the snapshot before broadcasting. A solo view must not include
// unrevealed categories in OBS, the LCD or a reconnecting client.
func selectResultGroup(board *config.ResultBoard, group string) error {
	if group == "" {
		return nil
	}
	if !strings.HasPrefix(board.ID, "i2p-final-") {
		return errors.New("این جدول دسته‌بندی دانشکده‌ای ندارد")
	}
	selected := make([]config.ResultRow, 0, len(board.Rows))
	for _, row := range board.Rows {
		category := "retry"
		if row.Winner {
			category = "silver"
		} else if row.Badge == "مرحلهٔ پردیس" {
			category = "campus"
		}
		if group == category {
			selected = append(selected, row)
		}
	}
	if len(selected) == 0 {
		return errors.New("این دانشکده در بخش انتخابی تیمی ندارد")
	}
	board.Rows = selected
	return nil
}
