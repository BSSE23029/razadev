#!/bin/sh
# Rebuilds the programs that run in the browser. Needs Go and Rust with the
# wasm32-unknown-unknown target. The site itself does not need any of this.
#   ./wasm/build.sh            writes into static/
#   ./wasm/build.sh some/dir   writes there instead
set -eu
here=$(cd "$(dirname "$0")" && pwd)
out=${1:-"$here/../static"}
mkdir -p "$out/chess" "$out/look-inside"
out=$(cd "$out" && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

# get <repo> <commit> checks out one exact version.
get() {
  git clone -q "https://github.com/BSSE23029/$1" "$tmp/$1"
  git -C "$tmp/$1" checkout -q "$2"
}
# web <repo> <wrapper> <file> compiles a wrapper inside the repo it wraps.
web() {
  mkdir -p "$tmp/$1/cmd/web"
  cp "$here/$2/main.go" "$tmp/$1/cmd/web/"
  (cd "$tmp/$1" && GOOS=js GOARCH=wasm go build -trimpath -ldflags='-s -w' -o "$tmp/$2.wasm" ./cmd/web)
  gzip -9 -n -c "$tmp/$2.wasm" > "$3"
}

get chess-go 483dd9c0f9ad5d5f4acd2e152b49f046b7329b36
get netscope c3950c772667d5bf9f185d8149605ac52d475c03
web chess-go chess "$out/chess/chess.wasm.gz"
web netscope netscope "$out/look-inside/netscope.wasm.gz"
# The remap keeps local folder names out of the file.
(cd "$here/portunus" && RUSTFLAGS="--remap-path-prefix=${CARGO_HOME:-$HOME/.cargo}=cargo --remap-path-prefix=$here=wasm" cargo build -q --release --locked --target wasm32-unknown-unknown --target-dir "$tmp/rust")
cp "$tmp/rust/wasm32-unknown-unknown/release/torrent_reader.wasm" "$out/look-inside/"

# To look for more puzzles, copy puzzles/ to cmd/puzzles in chess-go and run:
#   go run ./cmd/puzzles -seconds 60 -seed 3 -o <this site>/data/puzzles.json
