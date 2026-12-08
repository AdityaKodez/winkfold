let audioContext: AudioContext | undefined;
let copySound: Promise<AudioBuffer> | undefined;

async function prepareCopyAudio() {
  const context = audioContext ??= new AudioContext();
  if (context.state !== "running") await context.resume();
  return context;
}

async function loadCopySound(context: AudioContext) {
  const response = await fetch("/sounds/copy-confirm.mp3");
  if (!response.ok) throw new Error(`Could not load copy sound (${response.status})`);
  return context.decodeAudioData(await response.arrayBuffer());
}

async function playCopySound(context: AudioContext) {
  copySound ??= loadCopySound(context).catch((error) => {
    copySound = undefined;
    throw error;
  });

  const buffer = await copySound;
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = buffer;
  gain.gain.value = 0.34;
  source.connect(gain).connect(context.destination);
  source.onended = () => gain.disconnect();
  source.start();
}

export function copyText(text: string): Promise<void> {
  const copied = navigator.clipboard.writeText(text);
  // Resume during the click so playback remains available after the clipboard write.
  void Promise.all([copied, prepareCopyAudio()])
    .then(([, context]) => playCopySound(context))
    .catch(() => {
      // Copy status comes from the clipboard. Audio can be blocked or unavailable.
    });
  return copied;
}
