import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { conceptosDelDesglose } from '../retiros/desglose-del-retiro.js';
import { AtenderMovimientoPorCambiar } from './atender-movimiento-por-cambiar.js';

const operador = { usuarioId: 'u', cuentaId: 'c', empresaId: 'e', esSuperacceso: false } as Operador;
const aviso = { movimientoId: 'm1', cambio: 'anular' } as never;

function atender(datos: {
  pagos?: Array<{ estado: string }>;
  retiros?: Array<{ estado: string }>;
  anticipos?: Array<{ estado: string }>;
  abono?: boolean;
  retencion?: boolean;
}) {
  return new AtenderMovimientoPorCambiar({
    unidadDeTrabajo: { ejecutar: (_operador: Operador, trabajo: () => Promise<unknown>) => trabajo() } as never,
    pagos: { delMovimiento: async () => datos.pagos ?? [] } as never,
    retiros: { delMovimiento: async () => datos.retiros ?? [] } as never,
    descuentos: { delMovimiento: async () => datos.anticipos ?? [] } as never,
    abonos: { respaldaAlguno: async () => datos.abono ?? false },
    retenciones: { respaldaAlguno: async () => datos.retencion ?? false },
  }).ejecutar(operador, aviso);
}

describe('atender el aviso de un movimiento de Bancos por cambiar', () => {
  it('no hace nada si el movimiento no es de Planilla', async () => {
    await expect(atender({})).resolves.toBeUndefined();
  });

  it('rechaza si respalda un pago vigente o un retiro no anulado', async () => {
    await expect(atender({ pagos: [{ estado: 'vigente' }] })).rejects.toThrow(/Planilla/);
    await expect(atender({ retiros: [{ estado: 'liquidado' }] })).rejects.toThrow(/Planilla/);
  });

  it('rechaza si respalda un pago de retenciones vigente', async () => {
    await expect(atender({ retencion: true })).rejects.toThrow(/Planilla/);
  });

  it('rechaza si respalda el pago de un anticipo que no está anulado', async () => {
    await expect(atender({ anticipos: [{ estado: 'terminado' }] })).rejects.toThrow(/anticipo/);
    await expect(atender({ anticipos: [{ estado: 'anulado' }] })).resolves.toBeUndefined();
  });

  it('rechaza si respalda un abono o un reintegro vigente, sin nombre ni monto', async () => {
    await expect(atender({ abono: true })).rejects.toThrow(
      'Este movimiento es de un abono o reintegro de Planilla. Anúlelo desde Planilla, en el descuento del trabajador',
    );
  });

  it('deja pasar lo que ya está anulado', async () => {
    await expect(
      atender({ pagos: [{ estado: 'anulado' }], retiros: [{ estado: 'anulado' }] }),
    ).resolves.toBeUndefined();
  });
});

describe('el reparto por concepto de un retiro', () => {
  it('separa lo pagado, el faltante y lo que sigue en el retiro, sin líneas en cero', () => {
    const retiro = { montoCentavos: 300000, faltanteCentavos: 1000 };

    expect(conceptosDelDesglose(retiro, 200000)).toEqual([
      { claveDeSistema: 'pago_de_planilla', montoCentavos: 200000 },
      { claveDeSistema: 'faltante_de_efectivo_de_planilla', montoCentavos: 1000 },
      { claveDeSistema: 'efectivo_para_planilla', montoCentavos: 99000 },
    ]);
    expect(conceptosDelDesglose({ montoCentavos: 300000, faltanteCentavos: 0 }, 0)).toEqual([
      { claveDeSistema: 'efectivo_para_planilla', montoCentavos: 300000 },
    ]);
  });
});
