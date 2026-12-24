//go:build js

// Command web lets the browser use netscope's own analyzers on a request that
// somebody pasted or picked. It never listens to a network.
package main

import (
	"bufio"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/textproto"
	"net/url"
	"strings"
	"syscall/js"
	"time"

	"netscope/internal/analyze"
	"netscope/internal/core"
	"netscope/internal/dissect"
	"netscope/internal/profile"
)

type result struct {
	Error    string             `json:"error,omitempty"`
	Method   string             `json:"method"`
	Path     string             `json:"path"`
	Proto    string             `json:"proto"`
	Query    []core.Field       `json:"query"`
	Headers  []core.Field       `json:"headers"`
	Body     string             `json:"body"`
	JSON     bool               `json:"json"`
	Claims   string             `json:"claims,omitempty"`
	Findings []core.Finding     `json:"findings"`
	Blocks   []core.HeaderBlock `json:"blocks"`
	Payload  int                `json:"payload"`
	Frame    []int              `json:"frame"`
}

// read splits a request by hand, so that a request with small mistakes still opens.
func read(raw string) (*core.Exchange, result) {
	raw = strings.TrimLeft(strings.ReplaceAll(raw, "\r\n", "\n"), "\n ")
	head, body, _ := strings.Cut(raw, "\n\n")
	line, rest, _ := strings.Cut(head, "\n")
	parts := strings.Fields(line)
	if len(parts) < 2 || strings.ToUpper(parts[0]) != parts[0] || len(parts[0]) > 10 {
		return nil, result{Error: "The first line should look like this: GET /page HTTP/1.1"}
	}
	r := result{Method: parts[0], Path: parts[1], Proto: "HTTP/1.1", Body: body}
	if len(parts) > 2 {
		r.Proto = parts[2]
	}
	reader := textproto.NewReader(bufio.NewReader(strings.NewReader(rest + "\n\n")))
	header, err := reader.ReadMIMEHeader()
	if err != nil && err != io.EOF {
		return nil, result{Error: "Each header needs its own line, like this: Host: example.com"}
	}
	for _, l := range strings.Split(rest, "\n") {
		if k, v, ok := strings.Cut(l, ":"); ok {
			r.Headers = append(r.Headers, core.Field{Name: strings.TrimSpace(k), Value: strings.TrimSpace(v)})
		}
	}
	ex := &core.Exchange{Time: time.Now(), Method: r.Method, Host: header.Get("Host"), URL: r.Path, Proto: r.Proto, ReqBody: []byte(body)}
	ex.ReqHeaders = map[string][]string(header)
	return ex, r
}

func inspect(raw string) result {
	if len(raw) > 64<<10 {
		return result{Error: "Please keep it under 64 KB."}
	}
	ex, r := read(raw)
	if ex == nil {
		return r
	}
	profile.Passthrough{}.Decode(ex)
	r.JSON = ex.ReqLayers[0].Kind == "json"

	// Form fields and the address carry secrets as often as JSON does.
	add := func(name string, values url.Values) {
		flat := map[string]any{}
		for k := range values {
			flat[k] = values.Get(k)
		}
		if len(flat) > 0 {
			ex.ReqLayers = append(ex.ReqLayers, core.Layer{Name: name, Kind: "json", JSON: flat})
		}
	}
	if u, err := url.Parse(r.Path); err == nil {
		for k, v := range u.Query() {
			r.Query = append(r.Query, core.Field{Name: k, Value: strings.Join(v, ", ")})
		}
		add("address", u.Query())
	}
	if strings.Contains(ex.ReqHeaders.Get("Content-Type"), "form-urlencoded") {
		if form, err := url.ParseQuery(strings.TrimSpace(r.Body)); err == nil {
			add("form", form)
		}
	}
	kind, value, _ := strings.Cut(ex.ReqHeaders.Get("Authorization"), " ")
	switch strings.ToLower(kind) {
	case "bearer":
		ex.SetMeta("accessToken", strings.TrimSpace(value))
	case "basic":
		if b, err := base64.StdEncoding.DecodeString(strings.TrimSpace(value)); err == nil {
			_, pass, _ := strings.Cut(string(b), ":")
			ex.ReqLayers = append(ex.ReqLayers, core.Layer{Name: "login", Kind: "json", JSON: map[string]any{"password": pass}})
		}
	}
	analyze.Run([]core.Analyzer{&analyze.JWT{}, analyze.Secrets{}}, ex)
	r.Findings = ex.Findings
	if t := strings.Split(ex.Meta["accessToken"], "."); len(t) == 3 {
		if b, err := base64.RawURLEncoding.DecodeString(strings.TrimRight(t[1], "=")); err == nil && json.Valid(b) {
			r.Claims = string(b)
		}
	}

	frame := wrap([]byte(strings.ReplaceAll(strings.ReplaceAll(raw, "\r\n", "\n"), "\n", "\r\n")))
	view := dissect.Parse(frame, dissect.LinkEthernet)
	r.Blocks, r.Payload = view.Blocks, view.PayloadOffset
	for _, b := range frame[:min(len(frame), 320)] {
		r.Frame = append(r.Frame, int(b))
	}
	return r
}

// wrap puts the request in an example network frame. The addresses are the ones
// set aside for documentation, so they belong to nobody.
func wrap(payload []byte) []byte {
	payload = payload[:min(len(payload), 1400)]
	n := 40 + len(payload)
	f := []byte{0x02, 0, 0, 0, 0, 0x02, 0x02, 0, 0, 0, 0, 0x01, 0x08, 0,
		0x45, 0, byte(n >> 8), byte(n), 0x1c, 0x46, 0x40, 0, 64, 6, 0, 0, 192, 0, 2, 10, 203, 0, 113, 80,
		0xd4, 0x31, 0, 80, 0, 0, 0, 1, 0, 0, 0, 1, 0x50, 0x18, 0xff, 0xff, 0, 0, 0, 0}
	sum := 0
	for i := 14; i < 34; i += 2 {
		sum += int(f[i])<<8 | int(f[i+1])
	}
	for sum > 0xffff {
		sum = sum>>16 + sum&0xffff
	}
	f[24], f[25] = byte(^sum>>8), byte(^sum)
	return append(f, payload...)
}

func main() {
	js.Global().Set("netscope", js.FuncOf(func(_ js.Value, a []js.Value) (out any) {
		defer func() {
			if e := recover(); e != nil {
				out = `{"error":"This request could not be read."}`
			}
		}()
		b, err := json.Marshal(inspect(a[0].String()))
		if err != nil {
			return fmt.Sprintf(`{"error":%q}`, err.Error())
		}
		return string(b)
	}))
	js.Global().Call("postMessage", map[string]any{"ready": true})
	select {}
}
