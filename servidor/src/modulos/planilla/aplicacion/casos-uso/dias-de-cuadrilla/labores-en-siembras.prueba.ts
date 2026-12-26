import { describe, expect, it } from 'vitest';
import { trabajoSinSiembra } from './labores-en-siembras.js';
import type { FormasDelDia } from './leer-para-guardar.js';

const formas = new Map(
  [
    ['comun', 'comun_del_campo'],
    ['sinDestino', null],
    ['oficina', 'administracion'],
  ].map(([id, destinoDelCosto]) => [id, { destinoDelCosto }]),
);

const de = (...tarjetas: [string, string?][]) =>
  trabajoSinSiembra(
    {
      localidadId: 'finca',
      tarjetas: tarjetas.map(([formaDeLaborId, cicloId]) => ({ formaDeLaborId, lugar: cicloId ? { cicloId } : null })),
    } as never,
    { formas } as unknown as FormasDelDia,
  );

describe('lo anotado sin siembra que Cultivos podría tener ya', () => {
  it('el trabajo común va a la bolsa, aunque haya además una labor sin destino', () => {
    expect(de(['sinDestino'], ['comun'])).toEqual({ localidadId: 'finca', vaALaBolsa: true });
  });

  it('una labor sin destino cuenta, sin bolsa', () => {
    expect(de(['sinDestino'])).toEqual({ localidadId: 'finca', vaALaBolsa: false });
  });

  it('lo de la oficina y lo que va en una siembra no cuentan', () => {
    expect(de(['oficina'], ['sinDestino', 'ciclo'])).toBeNull();
  });
});
