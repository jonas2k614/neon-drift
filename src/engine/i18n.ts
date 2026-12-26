/**
 * Reusable lightweight typed i18n helper.
 */
export class I18n<L extends string, K extends string> {
  private locale: L;
  private dicts: Record<L, Record<K, string>>;

  constructor(defaultLocale: L, dicts: Record<L, Record<K, string>>) {
    this.locale = defaultLocale;
    this.dicts = dicts;
  }

  getLocale(): L {
    return this.locale;
  }

  setLocale(locale: L): void {
    if (locale in this.dicts) {
      this.locale = locale;
    }
  }

  t(key: K, vars?: Record<string, string | number>): string {
    const template = this.dicts[this.locale]?.[key] ?? String(key);
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, (_, name: string) =>
      name in vars ? String(vars[name]) : `{${name}}`,
    );
  }
}
