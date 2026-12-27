//go:build windows

package colors

import "golang.org/x/sys/windows"

func enableVT() error {
	h := windows.Handle(windows.Stdout)
	var mode uint32
	if err := windows.GetConsoleMode(h, &mode); err != nil {
		return err
	}
	mode |= windows.ENABLE_VIRTUAL_TERMINAL_PROCESSING
	return windows.SetConsoleMode(h, mode)
}

// disableQuickEdit stops a click in the console from entering Select mode.
// While the window title starts with "Select", the next console write blocks,
// so watch mode stops reading Game.log even though session pings keep going.
func disableQuickEdit() error {
	h, err := windows.GetStdHandle(windows.STD_INPUT_HANDLE)
	if err != nil {
		return err
	}
	var mode uint32
	if err := windows.GetConsoleMode(h, &mode); err != nil {
		return err
	}
	return windows.SetConsoleMode(h, consoleModeWithoutQuickEdit(mode))
}

func consoleModeWithoutQuickEdit(mode uint32) uint32 {
	mode &^= windows.ENABLE_QUICK_EDIT_MODE
	mode |= windows.ENABLE_EXTENDED_FLAGS
	return mode
}
