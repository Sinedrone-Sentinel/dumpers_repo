package main

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime/debug"
	"time"
)

// crashLogPath is %LOCALAPPDATA%\BP Dumper\crash.log, so it stays off the Desktop beside the exe.
func crashLogPath() string {
	local := os.Getenv("LOCALAPPDATA")
	if local == "" {
		home, _ := os.UserHomeDir()
		local = filepath.Join(home, "AppData", "Local")
	}
	return filepath.Join(local, "BP Dumper", "crash.log")
}

// keepCrashLog sends a crash from any goroutine to crash.log as well as the console,
// so a window that closes on a crash still leaves a record.
func keepCrashLog() {
	path := crashLogPath()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return
	}
	if info, err := os.Stat(path); err == nil && info.Size() > 1<<20 {
		_ = os.Remove(path)
	}
	f, err := os.OpenFile(path, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o644)
	if err != nil {
		return
	}
	defer f.Close()
	fmt.Fprintf(f, "--- BP Dumper %s started %s ---\n", dumperVersion(), time.Now().Format(time.RFC3339))
	_ = debug.SetCrashOutput(f, debug.CrashOptions{})
}
