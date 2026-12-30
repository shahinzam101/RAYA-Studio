//go:build windows

package main

import (
	"strings"
	"syscall"
	"unsafe"
)

func showFailure(message string) {
	clean := strings.ReplaceAll(message, "\x00", "")
	text, errText := syscall.UTF16PtrFromString(clean)
	title, errTitle := syscall.UTF16PtrFromString("RAYA Studio")
	if errText != nil || errTitle != nil || text == nil || title == nil {
		return
	}
	messageBox := syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW")
	_, _, _ = messageBox.Call(0, uintptr(unsafe.Pointer(text)), uintptr(unsafe.Pointer(title)), 0x10)
}
