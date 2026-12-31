// The notification settings, remembered in this browser, and the sound itself.
const SHOW_SETTING = "notifications";
const SETTING = "notificationSound";
const LAST_PLAYED = "notificationSoundFor"; // shared by all tabs, so only one of them plays

const NOTES = [[880, 0], [660, 0.16]]; // [frequency, start in seconds]
const NOTE_SECONDS = 0.35;
const VOLUME = 0.15;

let context;
const listeners = new Set();

export const isSoundOn = () => localStorage.getItem(SETTING) !== "off";

// Off only hides the count and mutes the sound: notifications are still saved for the user
export const areNotificationsOn = () => localStorage.getItem(SHOW_SETTING) !== "off";

export const subscribeToSettings = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export async function playSound() {
  // Browsers allow sound only after the user has clicked or typed on the page
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try {
    context ??= new AudioContext();
    await context.resume();
    for (const [frequency, delay] of NOTES) {
      const start = context.currentTime + delay;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(VOLUME, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + NOTE_SECONDS); // fades out
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + NOTE_SECONDS);
    }
  } catch {
    // No sound device or not supported: the bell still shows the count
  }
}

export function setNotificationsOn(on) {
  localStorage.setItem(SHOW_SETTING, on ? "on" : "off");
  listeners.forEach((listener) => listener());
}

export function setSoundOn(on) {
  localStorage.setItem(SETTING, on ? "on" : "off");
  listeners.forEach((listener) => listener());
  if (on) void playSound(); // lets the user hear what it sounds like
}

export function playSoundFor(id) {
  if (!areNotificationsOn() || !isSoundOn() || localStorage.getItem(LAST_PLAYED) === id) return;
  localStorage.setItem(LAST_PLAYED, id);
  void playSound();
}
