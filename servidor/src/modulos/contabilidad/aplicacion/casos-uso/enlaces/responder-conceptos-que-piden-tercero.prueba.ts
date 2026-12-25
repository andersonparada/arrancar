import { describe, expect, it } from 'vitest';
import { UnidadDeTrabajoEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { EnlaceDeConcepto } from '../../puertos/enlaces-de-conceptos.js';
import { ResponderConceptosQuePidenTercero } from './responder-conceptos-que-piden-tercero.js';

const preguntar = (enlaces: EnlaceDeConcepto[]) =>
  new ResponderConceptosQuePidenTercero({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    enlaces: { listar: async () => enlaces },
  }).ejecutar(operadorDePrueba(), { conceptoIds: ['anticipos', 'ventas'] });

describe('los conceptos que piden tercero', () => {
  it('manda el enlace propio y, sin él, el general', async () => {
    const enlaces = [
      { llave: null, pideTercero: true },
      { llave: 'ventas', pideTercero: false },
    ];
    expect(await preguntar(enlaces)).toEqual({ conceptoIds: ['anticipos'] });
  });

  it('sin enlaces ninguno lo pide', async () => {
    expect(await preguntar([])).toEqual({ conceptoIds: [] });
  });
});
