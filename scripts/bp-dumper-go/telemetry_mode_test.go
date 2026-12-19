package main

import "testing"

func TestTelemetryMode(t *testing.T) {
	t.Setenv("COMMAND_TENT_TELEMETRY", "")
	cases := []struct {
		env     string
		enabled bool
		quiet   bool
	}{
		{"", true, true},
		{"  ", true, true},
		{"true", true, false},
		{"1", true, false},
		{"false", false, false},
		{"off", false, false},
	}
	for _, c := range cases {
		on, quiet := telemetryMode(map[string]string{"COMMAND_TENT_TELEMETRY": c.env})
		if on != c.enabled || quiet != c.quiet {
			t.Errorf("%q: got enabled=%v quiet=%v, want %v %v", c.env, on, quiet, c.enabled, c.quiet)
		}
	}

	t.Setenv("COMMAND_TENT_TELEMETRY", "false")
	if on, _ := telemetryMode(map[string]string{"COMMAND_TENT_TELEMETRY": "true"}); on {
		t.Error("environment false should win over .env true")
	}
}
