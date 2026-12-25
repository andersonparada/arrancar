import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { faltaParaLigar, opcionesDeActivos } from './edicion-de-ligadura';

const fechas = { fechaDeInicio: '2027-01-01', fechaDeSiembra: '2025-03-01' };
const edicion = (activoId: string | null, fecha: string) => ({ abierta: true, activoId, fecha });

beforeEach(() => setActivePinia(createPinia()));

describe('ligar una plantación que ya producía', () => {
  it.each([
    [edicion(null, '2026-01-01'), /Elija el activo/],
    [edicion('a', ''), /desde cuándo/],
    [edicion('a', '2025-01-01'), /antes de la siembra/],
    [edicion('a', '2027-01-01'), /antes del 01\/01\/2027/],
  ])('dice qué falta: %o', (entrada, mensaje) => {
    expect(faltaParaLigar(entrada, fechas)).toMatch(mensaje);
  });

  it('deja pasar lo completo', () => {
    expect(faltaParaLigar(edicion('a', '2026-12-31'), fechas)).toBeNull();
  });

  it('ofrece los activos por nombre, con su código', () => {
    const activos = [
      { id: '2', codigo: 'AF-2', descripcion: 'Papayal' },
      { id: '1', codigo: 'AF-1', descripcion: 'Cafetal' },
    ];

    expect(opcionesDeActivos(activos).map((o) => o.texto)).toEqual(['Cafetal (AF-1)', 'Papayal (AF-2)']);
  });
});
