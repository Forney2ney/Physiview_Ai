import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampVolume,
  configureAudio,
  getAudioConfig,
  getSoundRecipe,
  playSound,
  type SoundEvent,
} from './sound';
import {
  DEFAULT_SETTINGS,
  loadDiagnosticMistakes,
  loadLessonProgress,
  loadSavedProblems,
  normalizeSettings,
} from './storage';

test('audio defaults to disabled with safe bounded volume', () => {
  const cfg = getAudioConfig();
  assert.equal(cfg.enabled, false);
  assert.equal(cfg.volume, 0.35);
});

test('playSound refuses playback when disabled', () => {
  configureAudio({ enabled: false, volume: 0.6 });
  assert.equal(playSound('click'), false);
  assert.equal(playSound('quizCorrect'), false);
});

test('clampVolume bounds out-of-range and NaN values cleanly', () => {
  assert.equal(clampVolume(-0.4), 0);
  assert.equal(clampVolume(1.9), 1);
  assert.equal(clampVolume(0.45), 0.45);
  assert.equal(clampVolume(Number.NaN), 0.35);
});

test('every SoundEvent has a subtle short procedural Web Audio recipe', () => {
  const events: SoundEvent[] = [
    'click',
    'calculate',
    'simStart',
    'simPause',
    'simReset',
    'quizCorrect',
    'quizIncorrect',
    'notify',
    'complete',
  ];
  for (const ev of events) {
    const recipe = getSoundRecipe(ev);
    assert.ok(recipe.length >= 1, `${ev} should have at least one segment`);
    for (const seg of recipe) {
      assert.ok(seg.freqStart >= 100 && seg.freqStart <= 2400);
      assert.ok(seg.durationSec > 0 && seg.durationSec <= 0.3);
      assert.ok(seg.gainPeak > 0 && seg.gainPeak <= 0.3);
    }
  }
});

test('normalizeSettings safely merges old stored settings with new audio/motion defaults', () => {
  const migrated = normalizeSettings({
    modelId: 'gemini-3.1-flash-lite',
    soundVolume: 4.5,
    animationIntensity: 'invalid' as unknown as 'full',
  });
  assert.equal(migrated.modelId, 'gemini-3.1-flash-lite');
  assert.equal(migrated.soundEnabled, DEFAULT_SETTINGS.soundEnabled);
  assert.equal(migrated.soundVolume, 1);
  assert.equal(migrated.animationIntensity, 'full');
  assert.equal(migrated.decorativeEffects, true);
});

test('storage helpers return safe SSR defaults without window/localStorage', () => {
  assert.deepEqual(loadSavedProblems(), []);
  assert.deepEqual(loadDiagnosticMistakes(), []);
  const lp = loadLessonProgress();
  assert.deepEqual(lp.completedLessonIds, []);
});
