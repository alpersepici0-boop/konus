// Whisper konuşma tanıma: telefonun içinde, ayrı bir iş parçacığında çalışır.
// Model ilk açılışta bir kez iner, sonra tarayıcı önbelleğinden internetsiz yüklenir.
// Kütüphane (transformers.js 4.3.2) ve WebAssembly çalışma motoru uygulamanın içinde (vendor/).
import { pipeline, env } from './vendor/transformers.min.js';

env.allowLocalModels = false;
env.useBrowserCache = true; // model dosyaları tarayıcı önbelleğinde kalır → internetsiz çalışır
const base = new URL('./vendor/', self.location.href).href;
env.backends.onnx.wasm.wasmPaths = {
  mjs: base + 'ort-wasm-simd-threaded.mjs',
  wasm: base + 'ort-wasm-simd-threaded.wasm',
};
// GitHub Pages çoklu iş parçacığı başlıklarını veremez; tek iş parçacığı en güvenlisi.
env.backends.onnx.wasm.numThreads = 1;

const MODELS = ['onnx-community/whisper-tiny.en', 'Xenova/whisper-tiny.en'];
let asr = null;

async function load() {
  let lastErr;
  for (const id of MODELS) {
    try {
      asr = await pipeline('automatic-speech-recognition', id, {
        device: 'wasm',
        dtype: 'q8',
        progress_callback: (p) => {
          if (p.status === 'progress') {
            self.postMessage({ type: 'progress', file: p.file, loaded: p.loaded, total: p.total });
          }
        },
      });
      // Isınma turu: ilk gerçek cümle hızlı çözülsün.
      await asr(new Float32Array(16000));
      self.postMessage({ type: 'ready', model: id });
      return;
    } catch (err) {
      lastErr = err;
    }
  }
  self.postMessage({ type: 'error', message: String(lastErr?.message ?? lastErr) });
}

self.onmessage = async (e) => {
  const { type, id, audio } = e.data;
  if (type === 'load') {
    if (!asr) await load();
    else self.postMessage({ type: 'ready' });
  } else if (type === 'transcribe') {
    const t0 = performance.now();
    try {
      const out = await asr(audio);
      self.postMessage({ type: 'result', id, text: (out.text ?? '').trim(), ms: Math.round(performance.now() - t0) });
    } catch (err) {
      self.postMessage({ type: 'result', id, text: '', ms: 0, error: String(err) });
    }
  }
};
