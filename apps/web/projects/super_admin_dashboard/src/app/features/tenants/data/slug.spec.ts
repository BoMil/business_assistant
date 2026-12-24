import { slugify } from './slug';

describe('slugify', () => {
  it.each([
    ['Acme Rentals', 'acme-rentals'],
    ['  Event   Pro!! 2026 ', 'event-pro-2026'],
    ['Šator Đurđevak Čačak Ćuprija Žabalj', 'sator-djurdjevak-cacak-cuprija-zabalj'],
    ['ŠĐČĆŽ', 'sdjccz'],
    ['Шатори Ђурђевак', 'satori-djurdjevak'],
    ['Љубовија Њива Џак Ћевап Чачак Жабаљ', 'ljubovija-njiva-dzak-cevap-cacak-zabalj'],
    ['Café Müller', 'cafe-muller'],
    ['---', ''],
  ])('%s → %s', (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });
});
