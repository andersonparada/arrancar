import { describe, expect, it } from 'vitest';
import type { RepartoDeAjusteDeCosto } from '../../core/contratos/inventarios-produccion.contratos.js';
import { desgloseDelCierre } from './desglose-del-cierre.js';

const salida = (movimientoId: string, montoCentavos: number) => ({
  ...{ movimientoId, documentoId: `doc-${movimientoId}`, clase: 'salida_por_venta', fecha: '2026-09-02' },
  ...{ tipoDeInventario: 'producto_terminado', destino: null, causa: null, conSoporte: null },
  ...{ conceptoDeGastoId: null, localidadId: null, departamentoId: null, activoFijoId: null },
  ...{ moduloDeOrigen: null, montoCentavos },
});

const reparto = (datos: Partial<RepartoDeAjusteDeCosto>): RepartoDeAjusteDeCosto => ({
  ...{ movimientoDeEntradaId: 'e1', absorbidoCentavos: 0, aResultadosCentavos: 0, sinSalidaCentavos: 0 },
  ...{ tipoDeInventario: 'producto_terminado', tipoDeLaEntrada: 'producto_terminado', porSalida: [] },
  ...datos,
});

describe('desgloseDelCierre', () => {
  it('une el ajuste y el deterioro por entrada y por salida', () => {
    const ajuste = reparto({
      absorbidoCentavos: 8_000,
      aResultadosCentavos: 12_000,
      porSalida: [salida('s1', 12_000)],
    });
    const deterioro = reparto({
      ...{ absorbidoCentavos: 12_000, aResultadosCentavos: 18_000, sinSalidaCentavos: 100 },
      porSalida: [salida('s1', 17_900)],
    });

    const { entradas, salidas } = desgloseDelCierre({
      ajustes: [{ ...ajuste, documentoId: 'ajuste-1' }],
      deterioro: [deterioro],
    });

    expect(entradas).toMatchObject([
      { documentoDeAjusteId: 'ajuste-1', absorbidoCentavos: 8_000, deterioroCentavos: 12_100 },
    ]);
    expect(salidas).toMatchObject([
      { movimientoDeEntradaId: 'e1', movimientoId: 's1', montoCentavos: 12_000, deterioroCentavos: 17_900 },
    ]);
  });

  it('una entrada que solo tiene deterioro no lleva documento de ajuste', () => {
    const { entradas, salidas } = desgloseDelCierre({ ajustes: [], deterioro: [reparto({ absorbidoCentavos: 500 })] });

    expect(entradas).toMatchObject([{ documentoDeAjusteId: null, absorbidoCentavos: 0, deterioroCentavos: 500 }]);
    expect(salidas).toEqual([]);
  });

  it('sin repartos queda vacío', () => {
    expect(desgloseDelCierre({ ajustes: [], deterioro: [] })).toEqual({ entradas: [], salidas: [] });
  });
});
