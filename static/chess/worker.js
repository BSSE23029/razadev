// Runs the Go chess engine off the main thread.
importScripts('/chess/wasm_exec.js');
onmessage = async e => {
  const [name, arg] = e.data;
  if (name != 'load') return postMessage({f: name, ...chessgo[name](arg)});
  const file = await fetch('/chess/chess.wasm.gz');
  const wasm = new Response(file.body.pipeThrough(new DecompressionStream('gzip')));
  const go = new Go(), engine = await WebAssembly.instantiate(await wasm.arrayBuffer(), go.importObject);
  go.run(engine.instance);
};
