import { describe, expect, it } from 'vitest';
import type { ConsultasParaContabilidad } from '../../puertos/consultas-para-contabilidad.js';
import { ResponderAContabilidadDeCuentasPorLiquidar } from './responder-a-contabilidad.js';

const consultas = (cambios: Partial<ConsultasParaContabilidad> = {}): ConsultasParaContabilidad => ({
  anticiposPorLiquidar: async () => ({ porJustificarCentavos: 150_000, cantidad: 2 }),
  documentosSinAsignar: async () => ({
    saldoCentavos: -56_000,
    cantidad: 1,
    atrasados: { cantidad: 1, desde: '2026-04-02' },
  }),
  ...cambios,
});

describe('lo que Cuentas por liquidar responde a Contabilidad', () => {
  it('da lo que los anticipos tienen por justificar y los documentos sin asignar, con los atrasados en pendientes', async () => {
    const respuesta = await new ResponderAContabilidadDeCuentasPorLiquidar(consultas()).saldos({ fecha: '2026-05-31' });

    expect(respuesta.nombreDelModulo).toBe('Cuentas por liquidar');
    expect(respuesta.lineas).toMatchObject([
      { rol: 'anticipos_por_liquidar', llave: null, montoCentavos: 150_000 },
      { rol: 'documentos_por_asignar', llave: null, montoCentavos: -56_000 },
    ]);
    expect(respuesta.pendientes).toEqual([expect.stringContaining('más de 30 días sin asignar a un anticipo')]);
    expect(respuesta.pendientes[0]).toContain('2026-04-02');
  });

  it('informa las dos líneas aunque estén en cero y sin pendientes', async () => {
    const responder = new ResponderAContabilidadDeCuentasPorLiquidar(
      consultas({
        anticiposPorLiquidar: async () => ({ porJustificarCentavos: 0, cantidad: 0 }),
        documentosSinAsignar: async () => ({ saldoCentavos: 0, cantidad: 0, atrasados: { cantidad: 0, desde: null } }),
      }),
    );

    const respuesta = await responder.saldos({ fecha: '2026-05-31' });

    expect(respuesta.lineas.map((l) => l.montoCentavos)).toEqual([0, 0]);
    expect(respuesta.pendientes).toEqual([]);
  });
});
