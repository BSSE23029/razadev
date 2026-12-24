//go:build js

// Command web exposes chess-go to a browser worker.
package main

import (
	"context"
	"strings"
	"syscall/js"
	"time"

	chess "chess-go"
	"chess-go/engine"
)

var game = chess.NewGame()

func state(err error) any {
	p := game.Position()
	moves, sans := []any{}, []any{}
	for _, m := range p.LegalMoves() {
		moves = append(moves, m.UCI())
	}
	q := chess.NewPosition()
	for _, m := range game.Moves() {
		s, _ := q.SAN(m)
		sans = append(sans, s)
		q, _ = q.Apply(m)
	}
	out := map[string]any{"fen": p.FEN(), "moves": moves, "san": sans, "check": p.InCheck(), "result": game.Result(), "profiles": profiles()}
	if played := game.Moves(); len(played) > 0 {
		out["last"] = played[len(played)-1].UCI()
	}
	if err != nil {
		out["error"] = err.Error()
	}
	return js.ValueOf(out)
}

func profiles() any {
	names := []any{}
	for _, p := range engine.Profiles() {
		names = append(names, p.String())
	}
	return names
}

func main() {
	api := map[string]any{
		"new": js.FuncOf(func(js.Value, []js.Value) any { game = chess.NewGame(); return state(nil) }),
		"play": js.FuncOf(func(_ js.Value, a []js.Value) any {
			v := strings.TrimSpace(a[0].String())
			err := game.PlayUCI(v)
			if err != nil {
				err = game.PlaySAN(v)
			}
			return state(err)
		}),
		"bot": js.FuncOf(func(_ js.Value, a []js.Value) any {
			ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
			defer cancel()
			profile, err := engine.ParseStrengthProfile(a[0].String())
			if err != nil {
				return state(err)
			}
			bot := engine.NewProfile(profile)
			bot.Evaluator = engine.PositionalEvaluator{}
			bot.Seed = uint64(time.Now().UnixNano())
			move, err := bot.ChooseMove(ctx, game.Position())
			if err == nil {
				err = game.Play(move)
			}
			return state(err)
		}),
	}
	js.Global().Set("chessgo", js.ValueOf(api))
	js.Global().Call("postMessage", map[string]any{"ready": true})
	select {}
}
