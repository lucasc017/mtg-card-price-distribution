import { describe, expect, it } from 'vitest';
import { THEME_OPTIONS, ThemeService } from './theme.service';

function createDocument(): { document: Document; attributes: Map<string, string> } {
  const attributes = new Map<string, string>();
  const root = {
    removeAttribute(name: string): void {
      attributes.delete(name);
    },
    setAttribute(name: string, value: string): void {
      attributes.set(name, value);
    },
  } as unknown as HTMLElement;

  return {
    document: { documentElement: root } as Document,
    attributes,
  };
}

function withDocument<T>(document: Document, callback: () => T): T {
  const originalDocument = globalThis.document;
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    value: document,
  });

  try {
    return callback();
  } finally {
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      value: originalDocument,
    });
  }
}

describe('ThemeService', () => {
  it('starts in system mode without a theme override', () => {
    const { document, attributes } = createDocument();

    const service = withDocument(document, () => new ThemeService());

    expect(service.theme()).toBe('system');
    expect(attributes.has('data-theme')).toBe(false);
  });

  it.each(THEME_OPTIONS)('applies the registered %s theme', ({ value }) => {
    const { document, attributes } = createDocument();
    const service = withDocument(document, () => new ThemeService());

    service.setTheme(value);

    expect(service.theme()).toBe(value);
    if (value === 'system') {
      expect(attributes.has('data-theme')).toBe(false);
    } else {
      expect(attributes.get('data-theme')).toBe(value);
    }
  });

  it('removes an explicit override when returning to system mode', () => {
    const { document, attributes } = createDocument();
    const service = withDocument(document, () => new ThemeService());

    service.setTheme('dark');
    service.setTheme('system');

    expect(service.theme()).toBe('system');
    expect(attributes.has('data-theme')).toBe(false);
  });

  it('rejects a theme that is not registered', () => {
    const { document } = createDocument();
    const service = withDocument(document, () => new ThemeService());

    expect(() => service.setTheme('sepia' as never)).toThrow('Unsupported theme: sepia');
  });
});
