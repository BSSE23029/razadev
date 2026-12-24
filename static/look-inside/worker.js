// Runs netscope's reader off the main thread.
importScripts('/chess/wasm_exec.js');
onmessage = async e => {
  if (e.data != null) return postMessage(netscope(e.data));
  try {
    const file = await fetch('/look-inside/netscope.wasm.gz');
    const wasm = new Response(file.body.pipeThrough(new DecompressionStream('gzip')));
    const go = new Go(), reader = await WebAssembly.instantiate(await wasm.arrayBuffer(), go.importObject);
    go.run(reader.instance);
  } catch { postMessage({failed: true}); }
};
