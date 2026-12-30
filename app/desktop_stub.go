//go:build !desktop

package main

import (
	"context"
	"io/fs"
	"net/http"

	"raya/internal/desktop"
	"raya/internal/diagnostics"
)

const desktopBuildAvailable = false

func runDesktopApp(
	_ context.Context,
	_ context.CancelFunc,
	_ fs.FS,
	_ http.Handler,
	_ string,
	_ *desktop.Service,
	_ *diagnostics.Logger,
) error {
	return errDesktopUnavailable
}
