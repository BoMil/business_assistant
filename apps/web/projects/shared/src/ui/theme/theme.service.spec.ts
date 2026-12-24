import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  const root = document.documentElement;

  function create(systemDark = false): ThemeService {
    vi.stubGlobal('matchMedia', () => ({ matches: systemDark }));
    return TestBed.inject(ThemeService);
  }

  beforeEach(() => {
    localStorage.clear();
    root.classList.remove('dark');
    root.removeAttribute('style');
  });

  afterEach(() => vi.unstubAllGlobals());

  it('defaults to the system preference when nothing is stored', () => {
    const theme = create(true);

    expect(theme.mode()).toBe('dark');
    expect(root.classList.contains('dark')).toBe(true);
  });

  it('prefers the stored mode over the system preference', () => {
    localStorage.setItem('ba.theme', 'light');

    const theme = create(true);

    expect(theme.mode()).toBe('light');
    expect(root.classList.contains('dark')).toBe(false);
  });

  it('toggle switches the mode and remembers it', () => {
    const theme = create(false);

    theme.toggle();

    expect(theme.mode()).toBe('dark');
    expect(root.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('ba.theme')).toBe('dark');

    theme.toggle();

    expect(theme.mode()).toBe('light');
    expect(root.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem('ba.theme')).toBe('light');
  });

  it('setBrand sets the primary/accent tokens with readable on-colors', () => {
    const theme = create();

    theme.setBrand({ primary: '#1d4ed8', accent: '#facc15' });

    expect(root.style.getPropertyValue('--ba-primary')).toBe('#1d4ed8');
    expect(root.style.getPropertyValue('--ba-on-primary')).toBe('#ffffff');
    expect(root.style.getPropertyValue('--ba-accent')).toBe('#facc15');
    expect(root.style.getPropertyValue('--ba-on-accent')).toBe('#111827');
    expect(theme.brand()).toEqual({ primary: '#1d4ed8', accent: '#facc15' });
  });

  it('setBrand adds a missing # and keeps the default token for a color that is not #rrggbb', () => {
    const theme = create();
    theme.setBrand({ primary: '#1d4ed8', accent: '#facc15' });

    theme.setBrand({ primary: '1A237E', accent: 'FF6F00AA' });

    expect(root.style.getPropertyValue('--ba-primary')).toBe('#1A237E');
    expect(root.style.getPropertyValue('--ba-on-primary')).toBe('#ffffff');
    expect(root.style.getPropertyValue('--ba-accent')).toBe('');
    expect(root.style.getPropertyValue('--ba-on-accent')).toBe('');
  });

  it('setBrand keeps the default token for an 8-digit ARGB color', () => {
    const theme = create();

    theme.setBrand({ primary: 'FF1A237E', accent: '#FF1A237E' });

    expect(root.style.getPropertyValue('--ba-primary')).toBe('');
    expect(root.style.getPropertyValue('--ba-on-primary')).toBe('');
    expect(root.style.getPropertyValue('--ba-accent')).toBe('');
  });

  it('clearBrand goes back to the default tokens', () => {
    const theme = create();
    theme.setBrand({ primary: '#1d4ed8', accent: '#facc15' });

    theme.clearBrand();

    expect(root.style.getPropertyValue('--ba-primary')).toBe('');
    expect(root.style.getPropertyValue('--ba-on-accent')).toBe('');
    expect(theme.brand()).toBeNull();
  });
});
