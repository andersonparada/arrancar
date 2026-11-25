import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { LineaNoRecibible, LineaSobrerrecibida } from '../../../dominio/errores-de-recepcion.js';
import { RecepcionConDocumentosPosteriores } from '../../../dominio/errores-de-recepcion.js';
import { ARTICULO, EscenarioDeRecepciones } from '../../../pruebas/escenario-de-recepciones.js';

let e: EscenarioDeRecepciones;

beforeEach(() => {
  e = new EscenarioDeRecepciones();
});

/** Recibe de la factura `lineaId` las libras dadas por los quetzales dados el día indicado; devuelve su entrada. */
async function recibir(lineaId: string, compra: { libras: string; quetzales: string; fecha?: string }) {
  const { libras, quetzales, fecha = '2026-09-01' } = compra;
  e.factura(lineaId, BigInt(quetzales.replace('.', '')));
  const [documento] = await e.recibir([e.renglon(lineaId, libras, quetzales)], { fecha });
  return { documento: documento!, entradaId: documento!.renglones[0]!.movimientoId };
}

const valorDelReparto = () => e.kardex.movimientos.find((m) => m.tipo === 'valor' && m.vigente)!;

describe('RegistrarCostoAdicional', () => {
  it('sube el costo de la entrada y absorbe solo lo que sigue en existencia: el resto va a resultados', async () => {
    const { entradaId } = await recibir('lf', { libras: '100', quetzales: '200.00' });
    await e.base.registrarSalida('40', { fecha: '2026-09-02' });

    const costo = await e.costoAdicional([entradaId], '30.00');

    expect(costo).toMatchObject({
      clase: 'costo_adicional',
      bodegaId: null,
      documentoDeCompraId: null,
      soporte: 'DUCA 26-0000123',
      costoTotal: '18.00',
    });
    expect(e.kardex.saldos.get(ARTICULO)).toMatchObject({ cantidad: 60_0000n, valor: 13_800n });
    expect(valorDelReparto()).toMatchObject({
      movimientoDeOrigenId: entradaId,
      costoTotal: 1_800n,
      montoAResultados: 1_200n,
    });
    expect(e.base.publicador.publicados.at(-1)).toMatchObject({
      nombre: 'inventarios.costo_ajustado',
      datos: {
        documentoDeCompraId: null,
        soporte: 'DUCA 26-0000123',
        repartos: [{ movimientoDeEntradaId: entradaId, absorbidoCentavos: 1_800, aResultadosCentavos: 1_200 }],
      },
    });
  });

  it('con otra compra de por medio absorbe con el factor exacto, no con el de la existencia (V-2)', async () => {
    const { entradaId } = await recibir('la', { libras: '100', quetzales: '200.00' });
    await recibir('lb', { libras: '900', quetzales: '1800.00' });
    await e.base.registrarSalida('500', { fecha: '2026-09-02' });

    const costo = await e.costoAdicional([entradaId], '30.00');

    expect(costo.costoTotal).toBe('15.00');
    expect(valorDelReparto()).toMatchObject({ costoTotal: 1_500n, montoAResultados: 1_500n });
  });

  it('con PEPS la salida agota la capa de la entrada y los Q30.00 van a resultados; la de B conserva 500 de 900 lb (5/9)', async () => {
    e.base.metodoInicial.metodo = 'peps';
    const a = await recibir('la', { libras: '100', quetzales: '200.00' });
    const b = await recibir('lb', { libras: '900', quetzales: '1800.00', fecha: '2026-09-02' });
    await e.base.registrarSalida('500', { fecha: '2026-09-03' });

    await e.costoAdicional([a.entradaId], '30.00');
    await e.costoAdicional([b.entradaId], '30.00');

    const repartos = e.kardex.movimientos.filter((m) => m.tipo === 'valor');
    expect(repartos.map((m) => [m.costoTotal, m.montoAResultados])).toEqual([
      [0n, 3_000n],
      [1_667n, 1_333n],
    ]);
  });

  it('si la entrada ya salió por completo todo va a resultados, y anular esa salida lo vuelve a repartir', async () => {
    const { entradaId } = await recibir('la', { libras: '100', quetzales: '200.00' });
    const salida = await e.base.registrarSalida('100', { fecha: '2026-09-02' });
    await recibir('lb', { libras: '100', quetzales: '200.00', fecha: '2026-09-03' });
    await e.costoAdicional([entradaId], '30.00');
    expect(valorDelReparto()).toMatchObject({ costoTotal: 0n, montoAResultados: 3_000n });
    e.base.publicador.publicados.length = 0;

    await e.base.anular('salida_por_consumo', salida.id);

    expect(valorDelReparto()).toMatchObject({ costoTotal: 3_000n, montoAResultados: 0n });
    expect(e.base.publicador.publicados.find((p) => p.nombre === 'inventarios.costo_recalculado')!.datos).toMatchObject(
      {
        repartos: [{ diferenciaAbsorbidoCentavos: 3_000, diferenciaAResultadosCentavos: -3_000 }],
      },
    );
    expect(e.kardex.recalculos.at(-1)).toMatchObject({ repartosAfectados: 1, diferenciaAResultados: -3_000n });
  });

  it('una salida registrada después con fecha anterior vuelve a repartir lo ya absorbido', async () => {
    const { entradaId } = await recibir('lf', { libras: '100', quetzales: '200.00' });
    await e.costoAdicional([entradaId], '30.00');
    expect(valorDelReparto()).toMatchObject({ costoTotal: 3_000n, montoAResultados: 0n });

    await e.base.registrarSalida('40', { fecha: '2026-09-02' });

    expect(valorDelReparto()).toMatchObject({ costoTotal: 1_800n, montoAResultados: 1_200n });
  });

  it('se reparte por el peso del artículo y falla si no lo tiene', async () => {
    const { entradaId } = await recibir('lf', { libras: '100', quetzales: '200.00' });

    await expect(e.costoAdicional([entradaId], '30.00', { base: 'peso' })).rejects.toThrow('no tiene peso');

    e.libro.pesos.set(ARTICULO, 1_0000n);
    await expect(e.costoAdicional([entradaId], '30.00', { base: 'peso' })).resolves.toMatchObject({
      costoTotal: '30.00',
    });
  });

  it('a mano usa las partes escritas', async () => {
    const a = await recibir('la', { libras: '100', quetzales: '200.00' });
    const b = await recibir('lb', { libras: '100', quetzales: '200.00' });

    const costo = await e.costoAdicional([a.entradaId, b.entradaId], '30.00', {
      base: 'manual',
      entradas: [
        { movimientoDeEntradaId: a.entradaId, parte: '5.00' },
        { movimientoDeEntradaId: b.entradaId, parte: '25.00' },
      ],
    });

    expect(costo.costoTotal).toBe('30.00');
    const partes = e.kardex.movimientos.filter((m) => m.tipo === 'valor').map((m) => m.parteDeReparto);
    expect(partes).toEqual([500n, 2_500n]);
  });

  it('con una línea del libro la deja aplicada por su monto y no pasa de lo que falta', async () => {
    const { entradaId } = await recibir('lf', { libras: '100', quetzales: '200.00' });
    e.factura('lflete', 3_000n);

    const costo = await e.costoAdicional([entradaId], '20.00', { lineaId: 'lflete', soporte: null });

    expect(costo).toMatchObject({ documentoDeCompraId: 'doc-lflete', soporte: null });
    await expect(e.costoAdicional([entradaId], '10.01', { lineaId: 'lflete', soporte: null })).rejects.toBeInstanceOf(
      LineaSobrerrecibida,
    );
    await expect(e.costoAdicional([entradaId], '10.00', { lineaId: 'lflete', soporte: null })).resolves.toBeDefined();
  });

  it('no acepta una nota de crédito, una línea que no existe ni una entrada que no es de una recepción', async () => {
    const { entradaId } = await recibir('lf', { libras: '100', quetzales: '200.00' });
    e.nota('ln', 'lf', 3_000n);

    await expect(e.costoAdicional([entradaId], '1.00', { lineaId: 'ln', soporte: null })).rejects.toBeInstanceOf(
      LineaNoRecibible,
    );
    await expect(e.costoAdicional([entradaId], '1.00', { lineaId: 'no-existe', soporte: null })).rejects.toBeInstanceOf(
      LineaNoRecibible,
    );
    await expect(e.costoAdicional(['no-existe'], '1.00')).rejects.toBeInstanceOf(RecursoNoEncontrado);
  });

  it('exige una fecha que no sea anterior a la de la entrada', async () => {
    const { entradaId } = await recibir('lf', { libras: '100', quetzales: '200.00', fecha: '2026-09-05' });

    await expect(e.costoAdicional([entradaId], '1.00', { fecha: '2026-09-04' })).rejects.toThrow('anterior');
  });

  it('al anularlo se restituye el costo, y mientras esté vigente la recepción no se anula', async () => {
    const { documento, entradaId } = await recibir('lf', { libras: '100', quetzales: '200.00' });
    const costo = await e.costoAdicional([entradaId], '30.00');

    await expect(e.anular('recepcion_de_compra', documento.id)).rejects.toBeInstanceOf(
      RecepcionConDocumentosPosteriores,
    );
    await e.anular('costo_adicional', costo.id);

    expect(e.kardex.saldos.get(ARTICULO)).toMatchObject({ cantidad: 100_0000n, valor: 20_000n });
    await expect(e.anular('recepcion_de_compra', documento.id)).resolves.toBeDefined();
  });
});
