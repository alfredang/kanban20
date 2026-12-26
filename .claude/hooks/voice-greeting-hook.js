"use strict";

/*
 * Voice greeting hook: speaks when the user opens the chatbot widget.
 * A browser event hook loaded by index.html, not a Claude Code hook.
 * Uses the browser's built-in speech synthesis.
 */
(() => {
  if (!("speechSynthesis" in window)) return; // The greeting is still shown as text.

  // Some browsers load the voice list lazily; asking early warms it up.
  speechSynthesis.getVoices();

  document.addEventListener("chatbot:open", (event) => {
    speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(event.detail.greeting);
    utterance.lang = "en-US";
    // Prefer a voice installed on the device, so no text leaves the browser.
    const voice = speechSynthesis.getVoices().find((v) => v.localService && v.lang.startsWith("en"));
    if (voice) utterance.voice = voice;
    utterance.pitch = 1.3; // A little higher, to suit the cute mascot.
    speechSynthesis.speak(utterance);
  });

  document.addEventListener("chatbot:close", () => speechSynthesis.cancel());
})();
