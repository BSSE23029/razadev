// Builds razadev into plain files in dist. Run "go run ." to build,
// or "go run . -serve :8080" to build and look at it.
package main

import (
	"bytes"
	"crypto/sha256"
	"embed"
	"encoding/json"
	"flag"
	"fmt"
	"html"
	"io/fs"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"text/template"
	"time"
)

// scripts are loaded only on the page that needs them.
var scripts = map[string]string{"your-app": "your-app.js", "web-request": "look-inside/look.js", "torrent": "look-inside/look.js", "chess": "chess/puzzle.js", "plan": "plan.js", "teach-ai": "teach-ai.js", "break-my-login": "break-login.js"}

// Base is the address of the live site. Change it here if the domain changes.
const Base = "https://razadev.pages.dev"

//go:embed all:pages
var pages embed.FS

//go:embed all:static
var static embed.FS

//go:embed data
var data embed.FS

type Project struct {
	ID, Name, Lang, Ver, Lic, DOI, About, What, How, Result, Title, URL string
}

type Site struct {
	Projects []Project
	Stack    [][]string
	Links    [][]string
}

type Page struct{ Slug, Name, Title, Desc string }

func (p Page) Path() string {
	if p.Slug == "home" {
		return "/"
	}
	return "/" + p.Slug + "/"
}

var all = []Page{
	{"home", "Home", "Mukarram Raza - Software Engineer", "Mukarram Raza is a software engineer who builds custom software: mobile apps, websites, ERP and CRM systems and AI automation, from planning to delivery."},
	{"services", "Services", "Software Development Services - Mukarram Raza", "AI and automation, mobile app development, website development, ERP and CRM systems, and software consulting. You keep full ownership of the finished product."},
	{"work", "Work", "Work and Projects - Mukarram Raza", "Selected work by Mukarram Raza: IEEE-published tuberculosis detection, a university learning platform, hotel booking, and open source software on GitHub."},
	{"about", "About", "About Mukarram Raza - Software Engineer", "Mukarram Raza is a software engineer specialising in mobile applications, web platforms and applied AI, who also builds complex systems from first principles."},
	{"contact", "Contact", "Contact Mukarram Raza - Discuss Your Project", "Contact Mukarram Raza about a mobile app, website, ERP, CRM or AI project, by message, email or LinkedIn. Every enquiry gets a personal reply."},
	{"tools", "Tools", "Tools and Technologies - Mukarram Raza", "The languages, frameworks, databases and cloud tools Mukarram Raza works with, including Flutter, React, Next.js, Node.js, Python, Go, Rust, AWS and PostgreSQL."},
	{"resume", "Résumé", "Résumé - Mukarram Raza, Software Engineer", "Read or download the one-page résumé of Mukarram Raza, software engineer: experience, projects, published research and technical skills."},
	{"research", "Research", "Research and Software Releases - Mukarram Raza", "IEEE research on tuberculosis classification from chest X-rays by Muhammad Mukarram and co-authors, plus open source releases archived with permanent DOIs."},
	{"plan", "Plan your project", "Plan Your Project: Cost Calculator and Brief - Mukarram Raza", "Work out what manual work costs your business each year, see what one system changes, and write a one-page project brief you can send or save."},
	{"break-my-login", "Break my login", "Break My Login: Five Login Attacks Explained - Mukarram Raza", "Try five well-known login tricks on a pretend shop, then see how a careful login stops each one. Runs in your browser with invented data."},
	{"teach-ai", "Teach a tiny AI", "Teach a Tiny AI by Drawing - Mukarram Raza", "Draw two shapes a few times and watch a small neural network learn to tell them apart, live in your browser. Your drawings are never uploaded."},
	{"your-app", "See your app", "See Your App: a Working Mobile App Example - Mukarram Raza", "Enter your business name and try a working example of a mobile app and office system for a restaurant, shop or salon. Free, with nothing to install."},
	{"chess", "Chess", "Play chess-go, a Chess Engine Written in Go - Mukarram Raza", "Play chess in your browser against chess-go, an open source engine written in Go by Mukarram Raza. Four levels and a new mate-in-two puzzle every day."},
	{"web-request", "Look inside a web request", "Look Inside a Web Request, Explained - Mukarram Raza", "Paste a web request and see what it reveals, from passwords to login passes, explained in plain words. It is read in your browser and never uploaded."},
	{"torrent", "Look inside a torrent file", "Torrent File Viewer: See What Is Inside - Mukarram Raza", "Open a torrent file and see its files, sizes, pieces, trackers and fingerprint without downloading anything. It is read in your browser and never uploaded."},
	{"year", "A year on GitHub", "A Year on GitHub - Mukarram Raza", "A year of Mukarram Raza's GitHub contributions drawn as a city, with one tower for every day."},
	{"courses", "Coursework", "Software Engineering Coursework and Labs - Mukarram Raza", "Coursework and lab projects by Mukarram Raza at Information Technology University: algorithms, operating systems, machine learning, Kubernetes, React and more."},
}

func must(err error) {
	if err != nil {
		log.Fatal(err)
	}
}

func read(f embed.FS, name string) string {
	b, err := f.ReadFile(name)
	must(err)
	return string(b)
}

func write(name string, body []byte) {
	name = filepath.Join("dist", filepath.FromSlash(name))
	must(os.MkdirAll(filepath.Dir(name), 0o755))
	must(os.WriteFile(name, body, 0o644))
}

const layout = `<!doctype html>
<html lang="en" data-t="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{{html .Title}}</title>
<meta name="description" content="{{html .Desc}}">
{{if .Missing}}<meta name="robots" content="noindex">{{else}}<link rel="canonical" href="{{.URL}}">
<meta name="author" content="Mukarram Raza">
<meta property="og:type" content="{{if eq .Slug "about"}}profile{{else}}website{{end}}">
<meta property="og:site_name" content="Mukarram Raza">
<meta property="og:title" content="{{html .Title}}">
<meta property="og:description" content="{{html .Desc}}">
<meta property="og:url" content="{{.URL}}">
<meta property="og:image" content="{{.Base}}/img/share.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Mukarram Raza, software engineer">
<meta name="twitter:card" content="summary_large_image">{{end}}
<link rel="icon" href="/favicon.ico?v=2" sizes="any">
<link rel="icon" type="image/png" sizes="64x64" href="/img/favicon.png?v=2">
{{range .Me}}<link rel="me" href="{{html .}}">
{{end}}<link rel="alternate" type="text/plain" href="/llms.txt" title="Facts and sources about Mukarram Raza">
<link rel="preload" href="/fonts/ibm-plex-sans-latin-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/site.css?v={{.CSS}}">
<script>try{if(localStorage.t=='dark')document.documentElement.dataset.t='dark'}catch{}</script>
{{if .Graph}}<script type="application/ld+json">{{.Graph}}</script>
{{end}}</head>
<body>{{.GoTop}}{{.Top}}<main>
{{.Body}}</main>{{.End}}
<script src="/site.js?v={{.JS}}"></script>
{{if .Extra}}<script src="{{.Extra}}"></script>
{{end}}</body>
</html>
`

const missing = `<div class="page" id="pg-404"><section><div class="hd"><h1 class="t">Page not found</h1></div><p>This page has moved or does not exist.</p><div class="row"><a class="btn go" href="/">Go to the home page</a><a class="btn" href="/contact/">Get in touch</a></div></section></div>
`

func sum(b []byte) string { return fmt.Sprintf("%x", sha256.Sum256(b))[:10] }

// current marks the page you are on in the menu, and the menu that holds it.
func current(top string, p Page) string {
	link := `href="` + p.Path() + `"`
	i := strings.Index(top, `<nav`)
	head, nav := top[:i], top[i:]
	nav = strings.ReplaceAll(nav, link+">", link+` aria-current="page">`)
	parts := strings.Split(nav, `<div class="more"><button class="mb"`)
	for n := 1; n < len(parts); n++ {
		menu, _, _ := strings.Cut(parts[n], "</div>")
		if strings.Contains(menu, `aria-current`) {
			parts[n] = ` aria-current="page"` + parts[n]
		}
	}
	return head + strings.Join(parts, `<div class="more"><button class="mb"`)
}

func releases(s Site) string {
	var b strings.Builder
	b.WriteString("<table><tr><th>name</th><th>version</th><th>license</th><th>doi</th></tr>")
	for _, p := range s.Projects {
		fmt.Fprintf(&b, `<tr><td>%s</td><td>%s</td><td>%s</td><td><a href="https://doi.org/%s">doi.org/%s</a></td></tr>`, p.ID, p.Ver, p.Lic, p.DOI, p.DOI)
	}
	return b.String() + "</table>"
}

// writePuzzles saves each chess puzzle in its own small file and returns how many there are.
func writePuzzles() string {
	var all []json.RawMessage
	must(json.Unmarshal([]byte(read(data, "data/puzzles.json")), &all))
	for i, p := range all {
		write(fmt.Sprintf("chess/puzzles/%d.json", i), p)
	}
	return fmt.Sprint(len(all))
}

func build() {
	must(os.RemoveAll("dist"))
	var site Site
	raw := read(data, "data/site.json")
	must(json.Unmarshal([]byte(raw), &site))
	year := loadYear()

	files, err := fs.Sub(static, "static")
	must(err)
	var css, js []byte
	must(fs.WalkDir(files, ".", func(name string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() || strings.HasPrefix(d.Name(), ".") {
			return err
		}
		body, err := fs.ReadFile(files, name)
		switch name {
		case "site.css":
			css = body
		case "site.js":
			var small bytes.Buffer
			must(json.Compact(&small, []byte(raw)))
			body = bytes.Replace(body, []byte("@@DATA@@"), small.Bytes(), 1)
			js = body
		}
		write(name, body)
		return err
	}))

	var me []string
	for _, l := range site.Links {
		if l[0] != "Email" && l[0] != "Discord" {
			me = append(me, l[1])
		}
	}
	shell := template.Must(template.New("page").Parse(layout))
	render := func(p Page, body, graph string) []byte {
		extra := scripts[p.Slug]
		if extra != "" {
			extra = "/" + extra + "?v=" + sum([]byte(read(static, "static/"+extra)))
		}
		var out bytes.Buffer
		must(shell.Execute(&out, map[string]any{
			"Slug": p.Slug, "Title": p.Title, "Desc": p.Desc, "URL": Base + p.Path(), "Base": Base, "Me": me,
			"Missing": graph == "", "Graph": graph, "CSS": sum(css), "JS": sum(js), "Body": body, "Extra": extra,
			"GoTop": read(pages, "pages/_gotop.html"), "Top": current(read(pages, "pages/_top.html"), p), "End": read(pages, "pages/_end.html"),
		}))
		return out.Bytes()
	}
	puzzles := writePuzzles()
	var index strings.Builder
	for _, p := range all {
		var body bytes.Buffer
		t := template.Must(template.New(p.Slug).Parse(read(pages, "pages/"+p.Slug+".html")))
		must(t.Execute(&body, map[string]string{"Puzzles": puzzles, "Start": strings.TrimSpace(read(pages, "pages/_start.html")), "Facts": year.facts(), "Year": year.draw(), "Releases": releases(site)}))
		write(strings.TrimPrefix(p.Path(), "/")+"index.html", render(p, body.String(), graph(p, site)))
		fmt.Fprintf(&index, "<url><loc>%s</loc></url>\n", html.EscapeString(Base+p.Path()))
	}
	write("404.html", render(Page{"404", "", "Page not found - Mukarram Raza", "This page does not exist."}, missing, ""))
	write("sitemap.xml", []byte(`<?xml version="1.0" encoding="UTF-8"?>`+"\n"+`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`+"\n"+index.String()+"</urlset>\n"))
	write("robots.txt", []byte("User-agent: *\nAllow: /\n\nSitemap: "+Base+"/sitemap.xml\n"))
	write("llms.txt", []byte(facts(site, year)))
	write("_headers", []byte("/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n/img/*\n  Cache-Control: public, max-age=86400\n/tools/*\n  Cache-Control: public, max-age=86400\n/llms.txt\n  Content-Type: text/plain; charset=utf-8\n"))
}

// serve shows dist the way the host does, including the 404 page.
func serve(addr string) {
	files := http.FileServer(http.Dir("dist"))
	log.Printf("http://localhost%s", addr)
	log.Fatal(http.ListenAndServe(addr, http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		name := filepath.Join("dist", filepath.Clean("/"+r.URL.Path))
		if info, err := os.Stat(name); err == nil && (!info.IsDir() || exists(filepath.Join(name, "index.html"))) {
			files.ServeHTTP(w, r)
			return
		}
		body, _ := os.ReadFile("dist/404.html")
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.WriteHeader(http.StatusNotFound)
		w.Write(body)
	})))
}

func exists(name string) bool { _, err := os.Stat(name); return err == nil }

func main() {
	addr := flag.String("serve", "", "address to serve the finished site on, such as :8080")
	refresh := flag.Bool("refresh", false, "save the latest GitHub calendar to data/days.json and stop")
	flag.Parse()
	if *refresh {
		save()
		return
	}
	start := time.Now()
	build()
	log.Printf("built %d pages in %s", len(all), time.Since(start).Round(time.Millisecond))
	if *addr != "" {
		serve(*addr)
	}
}
