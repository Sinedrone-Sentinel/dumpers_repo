package telemetry

import (
	"bufio"
	"encoding/xml"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

const defaultEndpoint = "127.0.0.1:2942"

// GameSettings is what the game itself says about telemetry on this PC.
// The passphrase never leaves the process.
type GameSettings struct {
	Enabled        bool
	Passphrase     string
	ActionsEnabled string // "true", "false" or "unknown"
}

type attrFile struct {
	Attrs []struct {
		Name  string `xml:"name,attr"`
		Value string `xml:"value,attr"`
	} `xml:"Attr"`
}

// ReadGameSettings reads the channel's attributes.xml and user.cfg.
// channelDir is the LIVE / PTU folder that holds Game.log.
func ReadGameSettings(channelDir string) GameSettings {
	out := GameSettings{ActionsEnabled: "unknown"}
	raw, err := os.ReadFile(filepath.Join(channelDir, "user", "client", "0", "Profiles", "default", "attributes.xml"))
	if err == nil {
		var f attrFile
		if xml.Unmarshal(raw, &f) == nil {
			for _, a := range f.Attrs {
				switch {
				case a.Name == "GameTelemetryEnabled":
					out.Enabled = a.Value == "1"
				case a.Name == "GameTelemetryPassphrase":
					out.Passphrase = strings.TrimSpace(a.Value)
				case strings.HasPrefix(a.Name, "GameTelemetry") && strings.Contains(a.Name, "Action"):
					out.ActionsEnabled = boolWord(a.Value == "1")
				}
			}
		}
	}
	if v, ok := readUserCfg(channelDir)["server.game.telemetry.trigger.actions.enabled"]; ok {
		out.ActionsEnabled = boolWord(v == "1" || strings.EqualFold(v, "true"))
	}
	return out
}

func readUserCfg(channelDir string) map[string]string {
	out := map[string]string{}
	f, err := os.Open(filepath.Join(channelDir, "user.cfg"))
	if err != nil {
		return out
	}
	defer f.Close()
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if line == "" || strings.HasPrefix(line, ";") || strings.HasPrefix(line, "--") {
			continue
		}
		k, v, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		out[strings.ToLower(strings.TrimSpace(k))] = strings.TrimSpace(v)
	}
	return out
}

var endpointRe = regexp.MustCompile(`\[sc\.game\.telemetry\.v1\.GameTelemetryService\]:\s*([0-9a-fA-F.:\[\]]+:\d+)`)

// ReadEndpoint returns the address the game's telemetry service listens on,
// from the latest registration line in Game.log.
func ReadEndpoint(gameLog string) (string, bool) {
	f, err := os.Open(gameLog)
	if err != nil {
		return defaultEndpoint, false
	}
	defer f.Close()
	found := ""
	sc := bufio.NewScanner(f)
	sc.Buffer(make([]byte, 64*1024), 4*1024*1024)
	for sc.Scan() {
		line := sc.Text()
		if !strings.Contains(line, "GameTelemetryService]") {
			continue
		}
		if m := endpointRe.FindStringSubmatch(line); m != nil {
			found = m[1]
		}
	}
	if found == "" {
		return defaultEndpoint, false
	}
	return found, true
}

// Exposure is "local" when only this PC can reach the port, otherwise "external".
func Exposure(endpoint string) string {
	host := endpoint
	if i := strings.LastIndex(endpoint, ":"); i > 0 {
		host = endpoint[:i]
	}
	host = strings.Trim(host, "[]")
	if host == "127.0.0.1" || host == "::1" || strings.EqualFold(host, "localhost") {
		return "local"
	}
	return "external"
}

// DialAddress is where this PC connects, even when the game listens on every interface.
func DialAddress(endpoint string) string {
	i := strings.LastIndex(endpoint, ":")
	if i <= 0 {
		return defaultEndpoint
	}
	return "127.0.0.1" + endpoint[i:]
}

func boolWord(v bool) string {
	if v {
		return "true"
	}
	return "false"
}
