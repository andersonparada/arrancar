import { describe, expect, it } from 'vitest';
import { esFechaIso } from './fecha-iso.js';

describe('esFechaIso', () => {
  it.each(['2026-12-08', '2024-02-29', '2026-01-01'])('acepta %s', (fecha) => {
    expect(esFechaIso(fecha)).toBe(true);
  });

  it.each(['2026-02-29', '2026-04-31', '2026-13-01', '2026-1-1', 'hoy', ''])('rechaza «%s»', (fecha) => {
    expect(esFechaIso(fecha)).toBe(false);
  });
});
