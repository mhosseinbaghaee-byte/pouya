# TinyASR voice input integration

Pouya's regular chat microphone, live-language microphone, and voice-call input share one hidden TinyASR host using the Persian WebAssembly model from TelegramMessenger/TinyASR.

- Upstream implementation: https://github.com/dkaraush/tinyasr
- Model card: https://huggingface.co/TelegramMessenger/TinyASR
- License: Apache-2.0 (upstream library and model files); the full upstream license text is included at `public/tinyasr/UPSTREAM-LICENSE.txt`.
- Persian model: `fa.tzf.gz`, downloaded lazily on the first microphone use from the upstream model repository; the same loaded runtime is reused by chat and voice-call input.
- WebAssembly runtime: fetched from the upstream `web/` directory.
- Audio processing: microphone audio is resampled to 16 kHz mono in an AudioWorklet and recognized locally in the browser. Raw audio is not uploaded to Pouya or to the model host.
- The compressed Persian model is approximately 36 MiB. Browser caching may reduce repeat downloads.
- The shared microphone integration pins recognition to Persian. Multilingual auto-detection is intentionally not enabled in these input flows.
- Automatic turn submission uses a 1.35-second silence interval after detected speech. This is a practical endpointing heuristic; long pauses can split one utterance and should be tuned with real users.
- Recognized text from either the chat microphone or voice-call flow is sent to Pouya's existing `askPouya` flow with a voice-transcript hint. The system prompt tells the LLM to interpret colloquial Persian, homophones, omitted punctuation, and context while avoiding guesses about names, numbers, units, and scientific terms.
- Verified corrections can be reused for high-confidence paraphrases only when the question intent and key content match closely; materially changed qualifiers are deliberately rejected.
- No TTS provider or key is configured by this change. Existing speech playback behavior is unchanged.

## Automated runtime smoke

On pull requests, CI opens the TinyASR runtime directly with a fake microphone, allows the upstream WASM/model host, waits for the Persian model to load, starts capture, and stops capture. This verifies the browser runtime and permission/capture path without calling TTS or the AI provider. It does not prove speech transcription accuracy.

## Validation limitations

CI can validate the TypeScript/UI integration and browser shell. Real microphone accuracy, Persian proper nouns, noise robustness, low-end Android memory/latency, and turn-boundary quality require device testing with real speech before broad release.
