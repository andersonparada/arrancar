import { describe, expect, it } from 'vitest';
import { pestanasDeLaPlanilla } from './pestanas-de-planilla';

describe('pestanasDeLaPlanilla', () => {
  it('con permiso de novedades ofrece las cuatro secciones, con su cuenta', () => {
    const pestanas = pestanasDeLaPlanilla({ recibos: 12, novedades: 30, porRevisar: 2, veNovedades: true });
    expect(pestanas.map((p) => p.clave)).toEqual(['recibos', 'novedades', 'avisos', 'costo']);
    expect(pestanas.map((p) => p.cuenta)).toEqual([12, 30, 2, undefined]);
  });

  it('sin permiso de novedades no las ofrece', () => {
    const pestanas = pestanasDeLaPlanilla({ recibos: 0, novedades: 0, porRevisar: 0, veNovedades: false });
    expect(pestanas.map((p) => p.clave)).toEqual(['recibos', 'avisos', 'costo']);
  });

  it('Pagos aparece entre Avisos y Costo cuando se puede ver, con cuántos pagos vigentes hay', () => {
    const pestanas = pestanasDeLaPlanilla({ recibos: 1, novedades: 0, porRevisar: 0, veNovedades: true, pagos: 2 });
    expect(pestanas.map((p) => p.clave)).toEqual(['recibos', 'novedades', 'avisos', 'pagos', 'costo']);
    expect(pestanas.find((p) => p.clave === 'pagos')?.cuenta).toBe(2);
  });
});
