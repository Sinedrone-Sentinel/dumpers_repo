//go:build windows

package colors

import (
	"testing"

	"golang.org/x/sys/windows"
)

func TestConsoleModeWithoutQuickEdit(t *testing.T) {
	before := uint32(0x1F7)
	after := consoleModeWithoutQuickEdit(before)
	if after&windows.ENABLE_QUICK_EDIT_MODE != 0 {
		t.Fatalf("quick edit still set: 0x%X", after)
	}
	if after&windows.ENABLE_EXTENDED_FLAGS == 0 {
		t.Fatalf("extended flags missing: 0x%X", after)
	}
	if after&windows.ENABLE_MOUSE_INPUT == 0 || after&windows.ENABLE_LINE_INPUT == 0 {
		t.Fatalf("unrelated input flags were cleared: 0x%X", after)
	}
}
