package diagnostics

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"os"
	"path/filepath"
	"runtime"
	"slices"
	"strings"
	"sync"
	"time"
)

const (
	DefaultMaxFileBytes = 5 << 20 // 5 MiB per JSONL file
	DefaultMaxBackups   = 7       // raya.jsonl + 7 rotated backups (~40 MiB cap)
	DefaultRingCapacity = 500
	DefaultLogFileName  = "raya.jsonl"
)

var sensitiveKeys = []string{
	"token",
	"password",
	"passwd",
	"secret",
	"authorization",
	"auth",
	"cookie",
	"set-cookie",
	"apikey",
	"api_key",
	"api-key",
}

// Entry represents a single structured JSONL log record.
type Entry struct {
	TS        string         `json:"ts"`
	Level     string         `json:"level"`
	Component string         `json:"component,omitempty"`
	Event     string         `json:"event,omitempty"`
	Msg       string         `json:"msg"`
	Fields    map[string]any `json:"fields,omitempty"`
}

// Stats captures a lightweight Go runtime health snapshot.
type Stats struct {
	GoVersion      string  `json:"goVersion"`
	OS             string  `json:"os"`
	Arch           string  `json:"arch"`
	PID            int     `json:"pid"`
	UptimeSec      float64 `json:"uptimeSec"`
	Goroutines     int     `json:"goroutines"`
	HeapAllocBytes uint64  `json:"heapAllocBytes"`
	HeapInuseBytes uint64  `json:"heapInuseBytes"`
	SysBytes       uint64  `json:"sysBytes"`
	NumGC          uint32  `json:"numGC"`
}

// Options configures a rotating JSONL Logger.
type Options struct {
	Dir           string
	FileName      string
	MaxFileBytes  int64
	MaxBackups    int
	RingCapacity  int
	MinLevel      slog.Level
	MirrorStderr  bool
	StderrWriter  io.Writer
}

// Logger is a thread-safe rotating JSONL logger with an in-memory ring buffer
// and a matching log/slog.Handler adapter.
type Logger struct {
	mu           sync.Mutex
	dir          string
	filePath     string
	maxFileBytes int64
	maxBackups   int
	minLevel     slog.Level
	mirrorStderr bool
	stderr       io.Writer
	file         *os.File
	size         int64
	startedAt    time.Time

	ring    []Entry
	ringCap int
	ringPos int
	ringLen int
	closed  bool
}

// New creates a Logger writing to opts.Dir/opts.FileName (when opts.Dir != "").
// If opts.Dir is empty, logs are held only in the in-memory ring buffer (and stderr if mirrored).
func New(opts Options) (*Logger, error) {
	if opts.FileName == "" {
		opts.FileName = DefaultLogFileName
	}
	if opts.MaxFileBytes <= 0 {
		opts.MaxFileBytes = DefaultMaxFileBytes
	}
	if opts.MaxBackups < 0 {
		opts.MaxBackups = DefaultMaxBackups
	}
	if opts.RingCapacity <= 0 {
		opts.RingCapacity = DefaultRingCapacity
	}
	if opts.StderrWriter == nil {
		opts.StderrWriter = os.Stderr
	}
	l := &Logger{
		dir:          opts.Dir,
		maxFileBytes: opts.MaxFileBytes,
		maxBackups:   opts.MaxBackups,
		minLevel:     opts.MinLevel,
		mirrorStderr: opts.MirrorStderr,
		stderr:       opts.StderrWriter,
		startedAt:    time.Now(),
		ring:         make([]Entry, opts.RingCapacity),
		ringCap:      opts.RingCapacity,
	}
	if opts.Dir != "" {
		if err := os.MkdirAll(opts.Dir, 0700); err != nil {
			return nil, err
		}
		l.filePath = filepath.Join(opts.Dir, opts.FileName)
		if err := l.openLocked(); err != nil {
			return nil, err
		}
	}
	return l, nil
}

func (l *Logger) openLocked() error {
	f, err := os.OpenFile(l.filePath, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0600)
	if err != nil {
		return err
	}
	info, err := f.Stat()
	if err != nil {
		_ = f.Close()
		return err
	}
	l.file = f
	l.size = info.Size()
	return nil
}

func (l *Logger) backupPath(index int) string {
	ext := filepath.Ext(l.filePath)
	base := strings.TrimSuffix(l.filePath, ext)
	return fmt.Sprintf("%s-%d%s", base, index, ext)
}

func (l *Logger) rotateLocked() error {
	if l.file != nil {
		_ = l.file.Close()
		l.file = nil
	}
	if l.maxBackups == 0 {
		_ = os.Remove(l.filePath)
		return l.openLocked()
	}
	_ = os.Remove(l.backupPath(l.maxBackups))
	for i := l.maxBackups - 1; i >= 1; i-- {
		src := l.backupPath(i)
		dst := l.backupPath(i + 1)
		if _, err := os.Stat(src); err == nil {
			_ = os.Remove(dst)
			_ = os.Rename(src, dst)
		}
	}
	dst := l.backupPath(1)
	_ = os.Remove(dst)
	if _, err := os.Stat(l.filePath); err == nil {
		if err := os.Rename(l.filePath, dst); err != nil {
			// Best effort reopen so logging continues instead of crashing broadcast.
			return l.openLocked()
		}
	}
	return l.openLocked()
}

// Dir returns the active log directory (empty if memory-only).
func (l *Logger) Dir() string {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.dir
}

// FilePath returns the primary JSONL log file path.
func (l *Logger) FilePath() string {
	l.mu.Lock()
	defer l.mu.Unlock()
	return l.filePath
}

// LogFiles returns the current primary and rotated JSONL log file paths (newest first).
func (l *Logger) LogFiles() []string {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.filePath == "" {
		return nil
	}
	var out []string
	if _, err := os.Stat(l.filePath); err == nil {
		out = append(out, l.filePath)
	}
	for i := 1; i <= l.maxBackups; i++ {
		p := l.backupPath(i)
		if _, err := os.Stat(p); err == nil {
			out = append(out, p)
		}
	}
	return out
}

// Log writes a structured entry, redacting sensitive keys automatically.
func (l *Logger) Log(level, component, event, msg string, fields map[string]any) {
	if l == nil {
		return
	}
	lvl := parseLevel(level)
	l.mu.Lock()
	if l.closed || lvl < l.minLevel {
		l.mu.Unlock()
		return
	}
	entry := Entry{
		TS:        time.Now().UTC().Format(time.RFC3339Nano),
		Level:     strings.ToLower(levelString(lvl)),
		Component: component,
		Event:     event,
		Msg:       msg,
		Fields:    RedactMap(fields),
	}
	l.recordLocked(entry)
	l.mu.Unlock()
}

func (l *Logger) Debug(component, event, msg string, fields ...map[string]any) {
	l.Log("debug", component, event, msg, mergeFields(fields))
}

func (l *Logger) Info(component, event, msg string, fields ...map[string]any) {
	l.Log("info", component, event, msg, mergeFields(fields))
}

func (l *Logger) Warn(component, event, msg string, fields ...map[string]any) {
	l.Log("warn", component, event, msg, mergeFields(fields))
}

func (l *Logger) Error(component, event, msg string, fields ...map[string]any) {
	l.Log("error", component, event, msg, mergeFields(fields))
}

func (l *Logger) recordLocked(entry Entry) {
	l.ring[l.ringPos] = entry
	l.ringPos = (l.ringPos + 1) % l.ringCap
	if l.ringLen < l.ringCap {
		l.ringLen++
	}

	line, err := json.Marshal(entry)
	if err != nil {
		return
	}
	line = append(line, '\n')

	if l.file != nil {
		if l.size > 0 && l.size+int64(len(line)) > l.maxFileBytes {
			_ = l.rotateLocked()
		}
		if l.file != nil {
			n, werr := l.file.Write(line)
			if werr == nil {
				l.size += int64(n)
			}
		}
	}
	if l.mirrorStderr && l.stderr != nil {
		_, _ = l.stderr.Write(bytes.Clone(line))
	}
}

// Recent returns up to limit entries in chronological order (oldest -> newest).
func (l *Logger) Recent(limit int) []Entry {
	if l == nil {
		return []Entry{}
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.ringLen == 0 {
		return []Entry{}
	}
	if limit <= 0 || limit > l.ringLen {
		limit = l.ringLen
	}
	out := make([]Entry, limit)
	start := (l.ringPos - limit + l.ringCap) % l.ringCap
	for i := 0; i < limit; i++ {
		out[i] = l.ring[(start+i)%l.ringCap]
	}
	return out
}

// RuntimeStats returns current process and Go runtime statistics.
func (l *Logger) RuntimeStats() Stats {
	var ms runtime.MemStats
	runtime.ReadMemStats(&ms)
	uptime := 0.0
	if l != nil {
		uptime = time.Since(l.startedAt).Seconds()
	}
	return Stats{
		GoVersion:      runtime.Version(),
		OS:             runtime.GOOS,
		Arch:           runtime.GOARCH,
		PID:            os.Getpid(),
		UptimeSec:      uptime,
		Goroutines:     runtime.NumGoroutine(),
		HeapAllocBytes: ms.HeapAlloc,
		HeapInuseBytes: ms.HeapInuse,
		SysBytes:       ms.Sys,
		NumGC:          ms.NumGC,
	}
}

// Close flushes and closes the underlying log file.
func (l *Logger) Close() error {
	if l == nil {
		return nil
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	l.closed = true
	if l.file != nil {
		_ = l.file.Sync()
		err := l.file.Close()
		l.file = nil
		return err
	}
	return nil
}

// SlogHandler returns a slog.Handler forwarding structured records to this Logger.
func (l *Logger) SlogHandler(defaultComponent string) slog.Handler {
	return &slogHandler{
		logger:    l,
		component: defaultComponent,
	}
}

type slogHandler struct {
	logger    *Logger
	component string
	attrs     []slog.Attr
	groups    []string
}

func (h *slogHandler) Enabled(_ context.Context, level slog.Level) bool {
	if h.logger == nil {
		return false
	}
	h.logger.mu.Lock()
	enabled := !h.logger.closed && level >= h.logger.minLevel
	h.logger.mu.Unlock()
	return enabled
}

func (h *slogHandler) Handle(_ context.Context, r slog.Record) error {
	fields := make(map[string]any)
	component := h.component
	event := ""
	addAttr := func(prefix string, a slog.Attr) {
		a.Value = a.Value.Resolve()
		if a.Key == "" {
			return
		}
		key := a.Key
		if prefix != "" {
			key = prefix + "." + key
		}
		switch key {
		case "component":
			component = fmt.Sprint(a.Value.Any())
		case "event":
			event = fmt.Sprint(a.Value.Any())
		default:
			fields[key] = attrToAny(a.Value)
		}
	}
	prefix := strings.Join(h.groups, ".")
	for _, a := range h.attrs {
		addAttr(prefix, a)
	}
	r.Attrs(func(a slog.Attr) bool {
		addAttr(prefix, a)
		return true
	})
	h.logger.Log(levelString(r.Level), component, event, r.Message, fields)
	return nil
}

func (h *slogHandler) WithAttrs(attrs []slog.Attr) slog.Handler {
	cp := *h
	cp.attrs = append(slices.Clone(h.attrs), attrs...)
	return &cp
}

func (h *slogHandler) WithGroup(name string) slog.Handler {
	if name == "" {
		return h
	}
	cp := *h
	cp.groups = append(slices.Clone(h.groups), name)
	return &cp
}

func attrToAny(v slog.Value) any {
	switch v.Kind() {
	case slog.KindGroup:
		m := make(map[string]any)
		for _, a := range v.Group() {
			m[a.Key] = attrToAny(a.Value.Resolve())
		}
		return m
	case slog.KindTime:
		return v.Time().UTC().Format(time.RFC3339Nano)
	case slog.KindDuration:
		return v.Duration().String()
	default:
		return v.Any()
	}
}

// RedactMap deep-copies fields and replaces any secret-like keys with "[REDACTED]".
func RedactMap(fields map[string]any) map[string]any {
	if len(fields) == 0 {
		return nil
	}
	out := make(map[string]any, len(fields))
	for k, v := range fields {
		if isSensitiveKey(k) {
			out[k] = "[REDACTED]"
			continue
		}
		out[k] = redactValue(v)
	}
	return out
}

func redactValue(v any) any {
	switch x := v.(type) {
	case map[string]any:
		return RedactMap(x)
	case []any:
		cp := make([]any, len(x))
		for i, item := range x {
			cp[i] = redactValue(item)
		}
		return cp
	case error:
		return x.Error()
	default:
		return v
	}
}

func isSensitiveKey(key string) bool {
	lower := strings.ToLower(strings.TrimSpace(key))
	for _, s := range sensitiveKeys {
		if lower == s || strings.Contains(lower, s) {
			return true
		}
	}
	return false
}

func mergeFields(sets []map[string]any) map[string]any {
	if len(sets) == 0 {
		return nil
	}
	if len(sets) == 1 {
		return sets[0]
	}
	merged := make(map[string]any)
	for _, s := range sets {
		for k, v := range s {
			merged[k] = v
		}
	}
	return merged
}

func parseLevel(level string) slog.Level {
	switch strings.ToLower(strings.TrimSpace(level)) {
	case "debug":
		return slog.LevelDebug
	case "warn", "warning":
		return slog.LevelWarn
	case "error":
		return slog.LevelError
	default:
		return slog.LevelInfo
	}
}

func levelString(level slog.Level) string {
	switch {
	case level <= slog.LevelDebug:
		return "debug"
	case level >= slog.LevelError:
		return "error"
	case level >= slog.LevelWarn:
		return "warn"
	default:
		return "info"
	}
}
