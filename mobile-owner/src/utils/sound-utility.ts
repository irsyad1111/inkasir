import { Audio } from 'expo-av';

let beepSound: Audio.Sound | null = null;
let loadPromise: Promise<void> | null = null;

/**
 * Configure audio mode and preload the beep sound.
 * Guarantees only one concurrent load operation occurs.
 */
export const loadBeepSound = (): Promise<void> => {
  if (beepSound) return Promise.resolve();
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      await Audio.setAudioModeAsync({
        playsInSilentModeIOS: true,
        allowsRecordingIOS: false,
        staysActiveInBackground: false,
        playThroughEarpieceAndroid: false,
      });

      const { sound } = await Audio.Sound.createAsync(
        require('../../assets/sounds/beep.wav'),
        { volume: 0 } // Load at volume 0 for warmup
      );
      beepSound = sound;

      // Warmup the audio engine to prevent cold-start silence
      try {
        await beepSound.playAsync();
        await beepSound.stopAsync();
        await beepSound.setVolumeAsync(1.0);
      } catch (warmupErr) {
        console.warn('Audio warmup skipped:', warmupErr);
      }
    } catch (error) {
      console.warn('Failed to load scan beep sound:', error);
    } finally {
      loadPromise = null;
    }
  })();

  return loadPromise;
};

/**
 * Play the preloaded beep sound with low latency.
 */
export const playBeepSound = async () => {
  try {
    if (!beepSound) {
      await loadBeepSound();
    }
    
    if (beepSound) {
      const status = await beepSound.getStatusAsync();
      if (status.isLoaded) {
        if (status.isPlaying) {
          try {
            await beepSound.stopAsync();
          } catch (e) {}
        }
        try {
          await beepSound.setPositionAsync(0);
        } catch (e) {}
        await beepSound.playAsync();
      } else {
        // If the sound object exists but is not loaded, reload and play
        beepSound = null;
        await loadBeepSound();
        const currentSound = beepSound as Audio.Sound | null;
        if (currentSound) {
          await currentSound.playAsync();
        }
      }
    }
  } catch (error) {
    console.warn('Failed to play scan beep sound:', error);
  }
};

/**
 * Unload the beep sound from memory to prevent leaks.
 */
export const unloadBeepSound = async () => {
  if (beepSound) {
    try {
      await beepSound.unloadAsync();
      beepSound = null;
    } catch (error) {
      console.warn('Failed to unload scan beep sound:', error);
    }
  }
};

