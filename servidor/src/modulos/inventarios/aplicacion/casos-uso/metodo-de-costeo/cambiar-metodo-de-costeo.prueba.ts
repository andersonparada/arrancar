import { beforeEach, describe, expect, it } from 'vitest';
import type { PedidoDeCambioDeMetodo } from '../../../dominio/cambio-de-metodo.js';
import {
  CambioDeMetodoConMesesCerrados,
  CambioDeMetodoNoPosterior,
  CambioDeMetodoSinAutorizacion,
  MetodoSinCambio,
  MetodoSinFijar,
} from '../../../dominio/errores-de-cambio-de-metodo.js';
import { ARTICULO, EscenarioDelKardex } from '../../../pruebas/escenario-del-kardex.js';
import { CambiarMetodoDeCosteo } from './cambiar-metodo-de-costeo.js';

let e: EscenarioDelKardex;

const pedido = (cambios: Partial<PedidoDeCambioDeMetodo> = {}): PedidoDeCambioDeMetodo => ({
  metodo: 'peps',
  autorizacionSatNumero: 'SAT-2026-001',
  autorizacionSatFecha: '2026-09-20',
  motivo: null,
  ...cambios,
});

const cambiar = (cambios: Partial<PedidoDeCambioDeMetodo> = {}) =>
  new CambiarMetodoDeCosteo(e.dependencias).ejecutar(e.operador, pedido(cambios));

beforeEach(() => {
  e = new EscenarioDelKardex();
});

/** 100 lb a Q200 (1.º), 100 lb a Q400 (3.º) y una salida de 100 lb (5 de septiembre): con promedio cuesta Q300. */
async function registrarConsumoConPromedio() {
  await e.registrarEntrada();
  await e.registrarEntrada({ fecha: '2026-09-03', renglones: e.compra('100', '400.00') });
  return e.registrarSalida('100', { fecha: '2026-09-05' });
}

describe('CambiarMetodoDeCosteo', () => {
  it('si ningún movimiento usó el método, se elige: no se cambia', async () => {
    await expect(cambiar()).rejects.toThrow(MetodoSinFijar);
  });

  it('rige desde el 1 de enero del año siguiente a la autorización, queda auditado y se publica', async () => {
    await e.registrarEntrada();

    const politica = await cambiar({ motivo: 'Resolución favorable' });

    expect(politica).toMatchObject({ metodo: 'promedio_ponderado', articulosRecalculados: 0 });
    expect(politica.historia[0]).toMatchObject({
      metodo: 'peps',
      desde: '2027-01-01',
      autorizacionSatNumero: 'SAT-2026-001',
      autorizacionSatFecha: '2026-09-20',
      fijado: false,
    });
    expect(e.auditoria.entradas.at(-1)).toMatchObject({
      recurso: 'inventarios.metodos-de-costeo',
      accion: 'cambiar_metodo',
      motivo: 'Resolución favorable',
      anterior: expect.objectContaining({ metodo: 'promedio_ponderado' }),
    });
    expect(e.publicador.publicados.at(-1)).toMatchObject({
      nombre: 'inventarios.metodo_cambiado',
      datos: { metodo: 'peps', metodoAnterior: 'promedio_ponderado', desde: '2027-01-01', recalculado: false },
    });
    expect(e.kardex.recalculos).toHaveLength(0);
  });

  it('exige la autorización de la SAT completa, real y no futura', async () => {
    await e.registrarEntrada();
    for (const mala of [
      { autorizacionSatNumero: '  ' },
      { autorizacionSatFecha: '2026-02-30' },
      { autorizacionSatFecha: '2026-10-01' },
      { autorizacionSatNumero: 'x'.repeat(61) },
    ]) {
      await expect(cambiar(mala)).rejects.toThrow(CambioDeMetodoSinAutorizacion);
    }
    expect(e.kardex.metodos).toHaveLength(1);
  });

  it('no cambia al mismo método ni a uno que rija antes del último cambio', async () => {
    await e.registrarEntrada();
    await expect(cambiar({ metodo: 'promedio_ponderado' })).rejects.toThrow(MetodoSinCambio);
    await cambiar();
    await expect(cambiar({ metodo: 'promedio_ponderado' })).rejects.toThrow(CambioDeMetodoNoPosterior);
  });

  it('autorización tarde con meses abiertos: recalcula las salidas con el método nuevo y fija la fila', async () => {
    const consumo = await registrarConsumoConPromedio();
    expect(consumo.costoTotal).toBe('300.00');

    const politica = await cambiar({ autorizacionSatFecha: '2025-03-10' });

    expect(politica.articulosRecalculados).toBe(1);
    expect(politica.historia[0]).toMatchObject({ desde: '2026-01-01', fijado: true });
    expect((await e.kardex.documento(consumo.id)).costoTotal).toBe('200.00');
    expect(e.kardex.saldos.get(ARTICULO)).toMatchObject({ valor: 40_000n, cantidad: 1_000_000n });
    expect(e.kardex.recalculos).toEqual([
      expect.objectContaining({ articuloId: ARTICULO, causa: 'cambio_de_metodo', documentoCausaId: null }),
    ]);
    expect(e.kardex.recalculos[0]!.metodoDeCosteoId).toBe(e.kardex.metodos.find((m) => m.metodo === 'peps')!.id);
    expect(e.publicador.nombres().slice(-2)).toEqual(['inventarios.metodo_cambiado', 'inventarios.costo_recalculado']);
    expect(e.publicador.publicados.at(-1)).toMatchObject({
      datos: {
        causa: 'cambio_de_metodo',
        documentoId: null,
        diferencias: [expect.objectContaining({ diferenciaCentavos: -10_000 })],
      },
    });
  });

  it('con movimientos y meses cerrados dice cuáles reabrir y no cambia nada', async () => {
    await registrarConsumoConPromedio();
    e.cierres.cerrados.push('2026-07-01', '2026-08-01');

    const intento = cambiar({ autorizacionSatFecha: '2025-03-10' });

    await expect(intento).rejects.toThrow(CambioDeMetodoConMesesCerrados);
    await expect(intento).rejects.toMatchObject({
      detalles: { desde: '2026-01-01', meses: ['2026-07-01', '2026-08-01'] },
    });
    expect(e.kardex.metodos).toHaveLength(1);
    expect(e.kardex.recalculos).toHaveLength(0);
  });

  it('con meses cerrados anteriores a lo que rige y sin movimientos desde entonces, sí cambia', async () => {
    await e.registrarEntrada();
    e.cierres.cerrados.push('2026-08-01');

    await expect(cambiar()).resolves.toMatchObject({ articulosRecalculados: 0 });
  });

  it('los movimientos nuevos y los recálculos posteriores respetan la historia del método', async () => {
    await registrarConsumoConPromedio();
    await cambiar({ autorizacionSatFecha: '2025-03-10' });

    await e.registrarEntrada({ fecha: '2026-09-06', renglones: e.compra('50', '150.00') });
    const consumo = await e.registrarSalida('120', { fecha: '2026-09-07' });
    expect(consumo.costoTotal).toBe('460.00');

    const anterior = await e.registrarSalida('10', { fecha: '2026-09-02' });
    expect(anterior.costoTotal).toBe('20.00');
    expect((await e.kardex.documento(consumo.id)).costoTotal).toBe('450.00');
  });

  it('toma el candado de todo el kardex antes que el de los artículos (así no se cuela un registro en curso)', async () => {
    await registrarConsumoConPromedio();
    e.kardex.orden.length = 0;

    await cambiar({ autorizacionSatFecha: '2025-03-10' });

    expect(e.kardex.orden[0]).toBe('bloquear_todo');
    expect(e.kardex.orden.indexOf('bloquear_todo')).toBeLessThan(e.kardex.orden.indexOf('bloquear'));
  });
});
