// Command puzzles uses chess-go to find positions where White mates in two
// moves and only one first move works.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"math/rand"
	"os"
	"runtime"
	"sync"
	"time"

	chess "chess-go"
)

type Puzzle struct {
	FEN    string   `json:"fen"`
	Key    string   `json:"key"`
	SAN    string   `json:"san"`
	First  []string `json:"first"` // every legal first move
	Reply  string   `json:"reply"`
	RSAN   string   `json:"rsan"`
	After  string   `json:"after"` // the position after the reply
	Second []string `json:"second"`
	Mates  []string `json:"mates"`
	quiet  bool
}

func mated(p chess.Position) bool { return p.InCheck() && len(p.LegalMoves()) == 0 }

func mates(p chess.Position) (out []string) {
	for _, m := range p.LegalMoves() {
		if n, err := p.Apply(m); err == nil && mated(n) {
			out = append(out, m.UCI())
		}
	}
	return out
}

func find(p chess.Position) *Puzzle {
	first := p.LegalMoves()
	if len(first) < 12 || len(mates(p)) > 0 {
		return nil
	}
	var out *Puzzle
	for _, m := range first {
		a, _ := p.Apply(m)
		replies := a.LegalMoves()
		if len(replies) == 0 {
			continue
		}
		var best *Puzzle
		for _, r := range replies {
			b, _ := a.Apply(r)
			w := mates(b)
			if len(w) == 0 {
				best = nil
				break
			}
			if best == nil || len(w) < len(best.Mates) {
				rsan, _ := a.SAN(r)
				best = &Puzzle{Reply: r.UCI(), RSAN: rsan, After: b.FEN(), Mates: w}
				for _, x := range b.LegalMoves() {
					best.Second = append(best.Second, x.UCI())
				}
			}
		}
		if best == nil {
			continue
		}
		if out != nil {
			return nil // two first moves work
		}
		out = best
		out.FEN, out.Key = p.FEN(), m.UCI()
		out.SAN, _ = p.SAN(m)
		out.quiet = !a.InCheck() && p.PieceAt(m.To).IsEmpty() && len(replies) > 2
	}
	if out != nil {
		for _, x := range first {
			out.First = append(out.First, x.UCI())
		}
	}
	return out
}

func main() {
	seconds, want, name := flag.Int("seconds", 40, "how long to look"), flag.Int("n", 1100, "how many to keep"), flag.String("o", "data/puzzles.json", "where to save, adding to what is there")
	from := flag.Int64("seed", 1, "change this to find different puzzles")
	flag.Parse()
	end := time.Now().Add(time.Duration(*seconds) * time.Second)
	var mu sync.Mutex
	var wg sync.WaitGroup
	seen, quiet, loud := map[string]bool{}, []*Puzzle{}, []*Puzzle{}
	for w := 0; w < max(1, runtime.NumCPU()-2); w++ {
		wg.Add(1)
		go func(seed int64) {
			defer wg.Done()
			r := rand.New(rand.NewSource(seed))
			for time.Now().Before(end) {
				p := chess.NewPosition()
				for ply := 0; ply < 90; ply++ {
					moves := p.LegalMoves()
					if len(moves) == 0 {
						break
					}
					if ply > 16 && p.Turn() == chess.White {
						if q := find(p); q != nil {
							mu.Lock()
							if !seen[q.FEN] {
								seen[q.FEN] = true
								if q.quiet {
									quiet = append(quiet, q)
								} else {
									loud = append(loud, q)
								}
							}
							mu.Unlock()
							break // one puzzle per game keeps them varied
						}
					}
					// Mostly sensible: prefer captures now and then, otherwise move freely.
					m := moves[r.Intn(len(moves))]
					for try := 0; try < 3 && p.PieceAt(m.To).IsEmpty(); try++ {
						m = moves[r.Intn(len(moves))]
					}
					p, _ = p.Apply(m)
				}
			}
		}(*from*1000 + int64(w))
	}
	wg.Wait()
	all := []*Puzzle{}
	if b, err := os.ReadFile(*name); err == nil {
		if err := json.Unmarshal(b, &all); err != nil {
			panic(err)
		}
	}
	old := map[string]bool{}
	for _, p := range all {
		old[p.FEN] = true
	}
	fresh := []*Puzzle{}
	for _, p := range append(quiet, loud...) {
		if !old[p.FEN] {
			fresh = append(fresh, p)
		}
	}
	// New ones go at the end, so the days already planned do not change.
	rand.New(rand.NewSource(*from)).Shuffle(len(fresh), func(i, j int) { fresh[i], fresh[j] = fresh[j], fresh[i] })
	all = append(all, fresh...)
	fmt.Println("quiet", len(quiet), "forcing", len(loud))
	all = all[:min(len(all), *want)]
	b, _ := json.Marshal(all)
	if err := os.WriteFile(*name, b, 0o644); err != nil {
		panic(err)
	}
}
