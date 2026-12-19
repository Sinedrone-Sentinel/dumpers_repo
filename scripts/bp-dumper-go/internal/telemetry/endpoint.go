package telemetry

// Public values. The anon key ships in the website bundle too; it only allows what row level
// security and function grants allow. The upload function checks the member's dr_ key itself.
const (
	DefaultSupabaseURL = "https://dcyugmcvlmhlfmillzma.supabase.co"
	publicAnonKey      = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRjeXVnbWN2bG1obGZtaWxsem1hIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA3NjMzNTEsImV4cCI6MjA5NjMzOTM1MX0.3argM7EC_fGcF7-CNFw0wPGaLem396zSPnB1hInUXBI"
)
