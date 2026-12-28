import { describe, expect, it } from 'vitest';
import { exigirAplicacionDesdeElAlta, mensajeDeLoteSinCabezas } from './aplicacion-antes-del-alta.js';
import { EventoFueraDeLaVida } from './vida-del-animal.js';

const alta = { fechaDeAlta: '2026-09-10', conBodega: true };

describe('medicina puesta antes del alta', () => {
  it('desde el día del alta pasa', () => {
    expect(() => exigirAplicacionDesdeElAlta('2026-09-10', alta)).not.toThrow();
  });

  it('antes del alta se rechaza y explica cómo anotarla', () => {
    const anotar = () => exigirAplicacionDesdeElAlta('2026-09-09', alta);

    expect(anotar).toThrow(EventoFueraDeLaVida);
    expect(anotar).toThrow('use la fecha del alta, escriba en los días de retiro los que faltaban ese día');
    expect(anotar).toThrow('No la descuente de la bodega.');
  });

  it('sin Inventarios no se nombra la bodega', () => {
    expect(() => exigirAplicacionDesdeElAlta('2026-09-09', { ...alta, conBodega: false })).not.toThrow(/bodega/);
    expect(mensajeDeLoteSinCabezas(false)).not.toContain('bodega');
    expect(mensajeDeLoteSinCabezas(true)).toContain('use la fecha de su entrada');
  });
});
