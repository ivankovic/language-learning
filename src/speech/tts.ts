// Web Speech API TTS playback — browser-native, no backend. Support/voice
// availability varies by browser and OS; this degrades to a no-op if
// unavailable rather than throwing.
//
// Safari/iOS in particular ignores `utterance.lang` for voice selection and
// falls back to the system default voice (usually English). We therefore
// explicitly pick a matching voice from `getVoices()` and assign it to
// `utterance.voice`. Voices load asynchronously, so we also listen for
// `voiceschanged` to handle the case where the first call happens before
// voices are ready.

export function isTtsAvailable(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function findVoice(langCode: string): SpeechSynthesisVoice | null {
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;

  const normalized = langCode.toLowerCase().replace("_", "-");
  const prefix = normalized.split("-")[0];

  // Prefer an exact BCP-47 match (e.g. "es-es"), then any voice for the
  // language (e.g. "es-mx", "es-us"), then fall back to null.
  return (
    voices.find((v) => v.lang.toLowerCase().replace("_", "-") === normalized) ??
    voices.find((v) => v.lang.toLowerCase().replace("_", "-").startsWith(prefix + "-")) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ??
    null
  );
}

export function speak(text: string, langCode: string): void {
  if (!isTtsAvailable()) return;

  const doSpeak = () => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = langCode;
    const voice = findVoice(langCode);
    if (voice) utterance.voice = voice;
    window.speechSynthesis.cancel(); // avoid overlapping utterances from rapid taps
    window.speechSynthesis.speak(utterance);
  };

  // Voices may not be loaded yet on first call (especially Safari). If
  // getVoices() is empty, wait for the voiceschanged event before speaking.
  if (window.speechSynthesis.getVoices().length === 0) {
    window.speechSynthesis.addEventListener("voiceschanged", doSpeak, { once: true });
    // Fallback: if voiceschanged never fires (some browsers), speak anyway
    // after a short delay so the user still gets *some* audio.
    setTimeout(() => {
      window.speechSynthesis.removeEventListener("voiceschanged", doSpeak);
      doSpeak();
    }, 500);
  } else {
    doSpeak();
  }
}
