import { describe, expect, it } from 'vitest';
import type { SalidaLeida } from '../../puertos/puertos-del-control-del-guardado.js';
import { leerElControlDelGuardado } from './armar-control-del-guardado.js';

const salida = (cambios: Partial<SalidaLeida>): SalidaLeida => ({
  ...{ fecha: '2027-01-05', numero: '1', destino: 'dueno', montoCentavos: 10_000, entregadoA: 'Ana' },
  ...{ concepto: null, tipoDeComprobante: null, numeroDeComprobante: null, banco: null, cuenta: null, boleta: null },
  ...{ motivo: 'Retiro', registradaPor: 'Ana', fechaDeAnulacion: null, motivoDeAnulacion: null },
  ...cambios,
});

describe('el control del dinero guardado en el reporte', () => {
  it('aparta lo del banco y suma por destino solo lo vigente al final del período', async () => {
    const salidas = [
      salida({}),
      salida({ fechaDeAnulacion: '2027-01-20' }),
      salida({ fechaDeAnulacion: '2027-02-02' }),
      salida({ destino: 'banco', montoCentavos: 25_000 }),
      salida({ fecha: '2026-12-30', fechaDeAnulacion: '2027-01-02' }),
    ];
    const control = await leerElControlDelGuardado(
      {
        salidas: async () => salidas,
        conteos: async () => [
          {
            ...{ fecha: '2027-01-05', hora: '17:40', registradoPor: 'Ana', contadoPor: null },
            ...{ contadoCentavos: 45_000, esperadoCentavos: 60_000 },
          },
        ],
        ajustes: async () => [],
        anotadoDespuesDeUnAjuste: async () => [],
      },
      { desde: '2027-01-01', hasta: '2027-01-31' },
    );
    expect(control.porComprobar).toMatchObject([{ destino: 'banco', monto: '250.00' }]);
    expect(control.salidas).toHaveLength(4);
    expect(control.salidasPorDestino).toEqual([
      { destino: 'banco', cantidad: 1, total: '250.00' },
      { destino: 'dueno', cantidad: 2, total: '200.00' },
    ]);
    expect(control.conteos).toMatchObject([{ contado: '450.00', esperado: '600.00', diferencia: '-150.00' }]);
  });
});
