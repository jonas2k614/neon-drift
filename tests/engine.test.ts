import { describe, expect, it } from 'vitest';
import { I18n, SafeStorage } from '../src/engine';
import type { StorageLike } from '../src/engine';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe('SafeStorage', () => {
  it('returns defaults when empty and persists updates', () => {
    const backend = createMemoryStorage();
    const store = new SafeStorage('test-key', 1, { score: 0, name: 'pilot' }, backend);

    expect(store.load()).toEqual({ score: 0, name: 'pilot' });
    expect(store.save({ score: 420, name: 'ace' })).toBe(true);
    expect(store.load()).toEqual({ score: 420, name: 'ace' });
  });

  it('falls back to defaults on version mismatch or corrupt JSON', () => {
    const backend = createMemoryStorage();
    backend.setItem('test-key', '{invalid-json');
    const store = new SafeStorage('test-key', 2, { score: 10 }, backend);
    expect(store.load()).toEqual({ score: 10 });

    backend.setItem('test-key', JSON.stringify({ version: 1, data: { score: 999 } }));
    expect(store.load()).toEqual({ score: 10 });
  });
});

describe('I18n', () => {
  it('switches locales and interpolates placeholders', () => {
    const i18n = new I18n<'zh' | 'en', 'hello' | 'goal'>('zh', {
      zh: { hello: '你好', goal: '目標 {n} 分' },
      en: { hello: 'Hello', goal: 'Reach {n} pts' },
    });

    expect(i18n.t('hello')).toBe('你好');
    expect(i18n.t('goal', { n: 1500 })).toBe('目標 1500 分');

    i18n.setLocale('en');
    expect(i18n.t('hello')).toBe('Hello');
    expect(i18n.t('goal', { n: 1500 })).toBe('Reach 1500 pts');
  });
});
