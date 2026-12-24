package main

import (
	"encoding/json"
	"fmt"
	"hash/fnv"
	"io"
	"log"
	"math"
	"math/rand"
	"net/http"
	"os"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"
)

const calendar = "https://github.com/users/BSSE23029/contributions"

type Day struct {
	Date  string
	Count int
}

type Year struct {
	Days                        []Day
	Total, Active, Streak, Best int
}

var (
	cell = regexp.MustCompile(`data-date="([\d-]+)" id="([\w-]+)"`)
	tip  = regexp.MustCompile(`<tool-tip[^>]* for="([\w-]+)"[^>]*>(\d+) contribution`)
)

// loadYear reads the public GitHub calendar, or the saved copy if GitHub does not answer.
func loadYear() Year {
	days, err := fetch()
	if err != nil {
		log.Printf("using the saved GitHub calendar: %v", err)
		var saved [][2]any
		must(json.Unmarshal([]byte(read(data, "data/days.json")), &saved))
		days = nil
		for _, d := range saved {
			days = append(days, Day{d[0].(string), int(d[1].(float64))})
		}
	}
	y, run := Year{Days: days}, 0
	for _, d := range days {
		y.Total += d.Count
		if d.Count == 0 {
			run = 0
			continue
		}
		run++
		y.Active++
		y.Streak = max(y.Streak, run)
		y.Best = max(y.Best, d.Count)
	}
	return y
}

// save keeps a copy of the calendar for builds that cannot reach GitHub.
func save() {
	days, err := fetch()
	must(err)
	var out strings.Builder
	for i, d := range days {
		if i > 0 {
			out.WriteString(",\n")
		}
		fmt.Fprintf(&out, "[%q,%d]", d.Date, d.Count)
	}
	must(os.WriteFile("data/days.json", []byte("["+out.String()+"]\n"), 0o644))
}

func fetch() ([]Day, error) {
	client := http.Client{Timeout: 15 * time.Second}
	res, err := client.Get(calendar)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	body, err := io.ReadAll(res.Body)
	if err != nil {
		return nil, err
	}
	counts := map[string]int{}
	for _, m := range tip.FindAllStringSubmatch(string(body), -1) {
		counts[m[1]], _ = strconv.Atoi(m[2])
	}
	var days []Day
	for _, m := range cell.FindAllStringSubmatch(string(body), -1) {
		days = append(days, Day{m[1], counts[m[2]]})
	}
	if len(days) < 360 || len(counts) == 0 {
		return nil, fmt.Errorf("status %d, %d days", res.StatusCode, len(days))
	}
	sort.Slice(days, func(i, j int) bool { return days[i].Date < days[j].Date })
	return days, nil
}

func comma(n int) string {
	s := strconv.Itoa(n)
	for i := len(s) - 3; i > 0; i -= 3 {
		s = s[:i] + "," + s[i:]
	}
	return s
}

func (y Year) facts() string {
	out := `<div class="facts">`
	for _, f := range []struct {
		n    int
		name string
	}{{y.Total, "contributions"}, {y.Active, "days active"}, {y.Streak, "day streak"}, {y.Best, "in one day"}} {
		out += fmt.Sprintf(`<div><b>%s</b><span class="m">%s</span></div>`, comma(f.n), f.name)
	}
	return out + "</div>"
}

type look struct {
	class, text, glow string
	sky               [5]string
	left, right       float64
}

var looks = []look{
	{"d", "#949d98", "#f2ffe9", [5]string{"#171b19", "#2b332f", "#3c5344", "#4a8a5a", "#7ee787"}, .32, .52},
	{"l", "#55605a", "#f4fff2", [5]string{"#e3e8e4", "#cfdad2", "#9fc7aa", "#4fa467", "#14713a"}, .18, .38},
}

// draw is the year as a city: one tower per day, one row of seven per week.
func (y Year) draw() string {
	const x0, y0, wx, wy, dx, dy, peak = 170.0, 196.0, 14.6, 2.4, -7.0, 6.6, 124.0
	var busy []int
	for _, d := range y.Days {
		if d.Count > 0 {
			busy = append(busy, d.Count)
		}
	}
	sort.Ints(busy)
	if len(busy) == 0 {
		busy = []int{1}
	}
	mark := func(q float64) int { return busy[int(float64(len(busy))*q)] }
	marks := []int{mark(.35), mark(.65), mark(.88)}
	at := func(w, d, h float64) (float64, float64) { return x0 + w*wx + d*dx, y0 + w*wy + d*dy - h }
	pt := func(w, d, h float64) string { a, b := at(w, d, h); return fmt.Sprintf("%.1f %.1f", a, b) }
	face := func(fill string, shade float64, pts ...string) string {
		path := `<path d="M` + strings.Join(pts, "L") + `z"`
		out := path + ` fill="` + fill + `"/>`
		if shade > 0 {
			out += fmt.Sprintf(`%s fill-opacity="%g"/>`, path, shade)
		}
		return out
	}
	windows := func(w, d, h float64, date, glow string) string {
		seed := fnv.New64a()
		seed.Write([]byte(date))
		r, path, step := rand.New(rand.NewSource(int64(seed.Sum64()))), "", wx*.44
		for row := 0; row < int((h-step*.5)/step); row++ {
			for _, a := range []float64{.14, .49} {
				if r.Float64() < .68 {
					px, py := at(w+a, d, h-step*.6-float64(row)*step)
					path += fmt.Sprintf("M%.1f %.1fl%.1f %.1fv%.1fl%.1f %.1fz", px, py, wx*.21, wy*.21, step*.55, -wx*.21, -wy*.21)
				}
			}
		}
		if path == "" {
			return ""
		}
		return `<path d="` + path + `" fill="` + glow + `" fill-opacity=".9"/>`
	}
	var out strings.Builder
	for _, c := range looks {
		fmt.Fprintf(&out, `<svg class="wd %s" viewBox="60 70 920 330" role="img" aria-label="A year of contributions as a city, one tower per day">`, c.class)
		last := ""
		for i, day := range y.Days {
			w, d := float64(i/7), float64(i%7)
			w1, d1, h, color := w+.86, d+.86, 0.0, c.sky[0]
			if day.Count > 0 {
				h = 3 + math.Sqrt(float64(day.Count)/float64(y.Best))*peak
				n := 1
				for _, m := range marks {
					if day.Count > m {
						n++
					}
				}
				color = c.sky[n]
			}
			roof := face(color, 0, pt(w, d, h), pt(w1, d, h), pt(w1, d1, h), pt(w, d1, h))
			if day.Count > 0 {
				out.WriteString("<g>" + face(color, c.left, pt(w, d1, h), pt(w1, d1, h), pt(w1, d1, 0), pt(w, d1, 0)) + windows(w, d1, h, day.Date, c.glow) +
					face(color, c.right, pt(w1, d, h), pt(w1, d1, h), pt(w1, d1, 0), pt(w1, d, 0)) + roof + "</g>")
			} else {
				out.WriteString(roof)
			}
			if i%7 == 0 {
				month := day.Date[5:7]
				if last != "" && month != last && w < 51 {
					lx, ly := at(w, 7.9, 0)
					when, _ := time.Parse("2006-01-02", day.Date)
					fmt.Fprintf(&out, `<text x="%.1f" y="%.1f" fill="%s" font-size="13">%s</text>`, lx, ly+12, c.text, when.Format("Jan"))
				}
				last = month
			}
		}
		out.WriteString("</svg>")
	}
	return out.String()
}
