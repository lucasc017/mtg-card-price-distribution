import { Injectable, signal } from '@angular/core';

export const THEME_OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const;

export type Theme = (typeof THEME_OPTIONS)[number]['value'];

export function isTheme(value: string): value is Theme {
  return THEME_OPTIONS.some((option) => option.value === value);
}

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly selectedTheme = signal<Theme>('system');
  public readonly theme = this.selectedTheme.asReadonly();

  public constructor(private readonly document: Document = globalThis.document) {}

  public setTheme(theme: Theme): void {
    if (!isTheme(theme)) {
      throw new Error(`Unsupported theme: ${theme}`);
    }

    this.selectedTheme.set(theme);
    if (theme === 'system') {
      this.document.documentElement.removeAttribute('data-theme');
      return;
    }

    this.document.documentElement.setAttribute('data-theme', theme);
  }
}
