// Camera, microphone, voice and screen: everything that touches the phone's hardware.
import { createTalkDetector } from "./talk.js";
import { STRINGS, t, language } from "./i18n.js";

const VENDOR = new URL("../vendor/mediapipe/", import.meta.url).href;

/* ---- camera ---- */
export async function openCamera(video, facing, size = { width: { ideal: 640 }, height: { ideal: 480 } }) {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException("No camera support", "NotSupportedError");
  const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, ...size }, audio: false });
  video.srcObject = stream; await video.play();
  return () => { stream.getTracks().forEach(x => x.stop()); video.srcObject = null; };
}

/* ---- body points ---- */
let model = null;
export function loadPoseModel() {
  model ??= (async () => {
    const { PoseLandmarker } = await import(VENDOR + "vision_bundle.mjs");
    const files = { wasmLoaderPath: VENDOR + "vision_wasm_internal.js", wasmBinaryPath: VENDOR + "vision_wasm_internal.wasm" };
    const make = delegate => PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: VENDOR + "pose_landmarker_lite.task", delegate }, runningMode: "VIDEO", numPoses: 1 });
    try { return await make("GPU"); } catch { return make("CPU"); }
  })().catch(e => { model = null; throw e; });
  return model;
}

/* ---- talking ---- */
export async function openMicrophone() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
  const ctx = new AudioContext(); await ctx.resume();
  const filter = (type, hertz) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = hertz; return f; };
  const meter = ctx.createAnalyser(); meter.fftSize = 2048;
  ctx.createMediaStreamSource(stream).connect(filter("highpass", 250)).connect(filter("lowpass", 3000)).connect(meter);
  const wave = new Float32Array(meter.fftSize), detector = createTalkDetector(); let talking = false;
  const timer = setInterval(() => {
    if (voiceBusy()) { talking = false; return; }              // never react to the app's own voice
    meter.getFloatTimeDomainData(wave);
    let sum = 0; for (const v of wave) sum += v * v;
    talking = detector.push(Math.sqrt(sum / wave.length), performance.now());
  }, 50);
  return { talking: () => talking, close() { clearInterval(timer); stream.getTracks().forEach(x => x.stop()); ctx.close(); } };
}

/* ---- voice ---- */
let voices = [], enabled = true, spokeAt = 0, busyUntil = 0;
const synth = globalThis.speechSynthesis;
const refresh = () => { voices = synth?.getVoices() ?? []; };
refresh(); synth?.addEventListener?.("voiceschanged", refresh);
export function setVoice(on) { enabled = on; if (!on) synth?.cancel(); }
export function speak(key) {
  if (!enabled || !synth) return;
  const find = code => voices.find(v => v.lang.toLowerCase().replace("_", "-").startsWith(code));
  const own = find(language()), voice = own || find("en");
  const u = new SpeechSynthesisUtterance(own ? t(key) : STRINGS.en[key]);
  if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = "en-IN";
  u.rate = .95; synth.cancel(); synth.speak(u); spokeAt = Date.now();
}
export function hush() { synth?.cancel(); }
/** Phones only allow speech after a tap, so the first tap says nothing out loud. */
export function unlockVoice() { if (synth && enabled) synth.speak(new SpeechSynthesisUtterance("")); }
function voiceBusy() {
  const now = Date.now();
  if (synth?.speaking && now - spokeAt < 12000) busyUntil = now + 700;     // the cap covers browsers that never clear it
  return now < busyUntil;
}

/* ---- keep the screen on ---- */
export function keepAwake() {
  let lock = null, wanted = true;
  const ask = async () => { try { if (wanted && document.visibilityState === "visible") lock = await navigator.wakeLock?.request("screen"); } catch { /* the phone may refuse on low battery */ } };
  ask(); document.addEventListener("visibilitychange", ask);
  return () => { wanted = false; document.removeEventListener("visibilitychange", ask); lock?.release?.().catch(() => {}); };
}
