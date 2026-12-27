import { describe, expect, it } from 'vitest';
import { planDeDevolucion, type EntradaDevolvible, type RenglonDevuelto } from './devolucion.js';
import { MontoDeLaNotaInvalido, NotaAplicadaAntesDeEmitirse, RebajaMayorQueLoRepartido } from './errores-de-notas.js';
import { LineaNoRecibible, LineaSobrerrecibida, NotaNoCorrespondeALasEntradas } from './errores-de-recepcion.js';
import { exigirNotaAplicable, exigirNotaSobreSaldos, type LineaDeCompra } from './linea-de-compra.js';
import { planDeRebajaDeFlete, propuestaDeRebajaDeFlete, type EntradaDelFlete } from './rebaja-de-flete.js';

const nota = (cambios: Partial<LineaDeCompra> = {}): LineaDeCompra => ({
  ...{ lineaId: 'ln1', documentoId: 'nc1', tipoDeDocumento: 'nota_de_credito', documentoVigente: true },
  ...{ documentoAfectadoId: null, facturaEnSaldos: true, documento: 'N-1', numeroDeLinea: 1 },
  ...{ fechaEmision: '2026-09-20', esInventario: true, costoCentavos: 30_000n, aplicadoCentavos: 0n },
  descartada: false,
  ...cambios,
});

const saldo = (movimientoId: string, costoCentavos: bigint): EntradaDevolvible => ({
  ...{ movimientoId, articuloId: 'a1', bodegaId: 'b1', loteId: null, documentoId: 's1' },
  ...{ documentoDeCompraId: null, deSaldoInicial: true, fecha: '2026-08-31', costoCentavos },
  ...{ cantidad: 100_0000n, devuelta: 0n },
});

const devuelto = (entrada: EntradaDevolvible, cantidad = 10_0000n): RenglonDevuelto => ({
  entrada,
  renglon: {
    ...{ articuloId: entrada.articuloId, loteId: null, cantidad, cantidadEscrita: cantidad },
    ...{ unidadEscritaId: 'u1', costoTotal: 0n },
  },
});

const devolver = (renglones: RenglonDevuelto[], cambios: Partial<Parameters<typeof planDeDevolucion>[0]> = {}) =>
  planDeDevolucion({
    ...{ fecha: '2026-09-21', nota: nota(), observaciones: null, renglones, montoDeLaNotaCentavos: 10_000n },
    ...cambios,
  });

describe('a qué se aplica una nota', () => {
  it('la del sistema anterior solo va al saldo inicial, y la de una factura sin saldos no', () => {
    expect(() => exigirNotaAplicable(nota())).toThrow(LineaNoRecibible);
    expect(() => exigirNotaSobreSaldos(nota())).not.toThrow();
    expect(() => exigirNotaSobreSaldos(nota({ facturaEnSaldos: false }))).toThrow(LineaNoRecibible);
  });
});

describe('devolución de mercadería del saldo inicial', () => {
  it('reparte el monto de la nota según el costo de cada renglón y no liga una recepción', () => {
    const plan = devolver([devuelto(saldo('e1', 30_000n)), devuelto(saldo('e2', 90_000n))]);

    expect(plan.renglones.map((renglon) => renglon.montoDeNota)).toEqual([2_500n, 7_500n]);
    expect(plan).toMatchObject({ documentoDeCompraId: 'nc1', documentoRelacionadoId: null });
  });

  it('pide el monto, que no pase de lo pendiente de la nota, y una fecha desde la de la nota', () => {
    const renglones = [devuelto(saldo('e1', 95_000n))];

    expect(() => devolver(renglones, { montoDeLaNotaCentavos: null })).toThrow(MontoDeLaNotaInvalido);
    expect(() => devolver(renglones, { montoDeLaNotaCentavos: 30_001n })).toThrow(LineaSobrerrecibida);
    expect(() => devolver(renglones, { fecha: '2026-09-19' })).toThrow(NotaAplicadaAntesDeEmitirse);
  });

  it('no mezcla el saldo inicial con una recepción', () => {
    const recibida = { ...saldo('e2', 100n), deSaldoInicial: false, documentoDeCompraId: 'f1' };

    expect(() => devolver([devuelto(saldo('e1', 100n)), devuelto(recibida)])).toThrow(NotaNoCorrespondeALasEntradas);
  });
});

const entradaDelFlete = (movimientoId: string, repartido: bigint, rebajado = 0n): EntradaDelFlete => ({
  ...{ movimientoId, articuloId: movimientoId, fecha: '2026-09-10' },
  ...{ repartidoCentavos: repartido, rebajadoCentavos: rebajado },
});

const rebajarFlete = (montoCentavos: bigint, entradas: EntradaDelFlete[]) =>
  planDeRebajaDeFlete({
    ...{ fecha: '2026-09-21', documentoDeCompraId: 'nc1', lineaDeCompraId: 'ln1', observaciones: null },
    ...{ flete: { lineaId: 'fl1', documentoId: 'f1' }, montoCentavos, entradas },
  });

describe('rebaja de un flete', () => {
  it('reparte entre las mismas entradas en proporción a su parte neta', () => {
    const plan = rebajarFlete(10_000n, [entradaDelFlete('a', 12_000n), entradaDelFlete('b', 8_000n)]);

    expect(plan.renglones.map((renglon) => renglon.reparto?.parte)).toEqual([-6_000n, -4_000n]);
    expect(plan.renglones[0]!.reparto).toMatchObject({ base: 'manual', lineaRebajada: { lineaId: 'fl1' } });
  });

  it('el tope es lo repartido menos las rebajas anteriores', () => {
    const entradas = [entradaDelFlete('a', 12_000n, 6_000n), entradaDelFlete('b', 8_000n, 8_000n)];

    expect(rebajarFlete(6_000n, entradas).renglones).toHaveLength(1);
    expect(() => rebajarFlete(6_001n, entradas)).toThrow(RebajaMayorQueLoRepartido);
  });

  it.each([
    { repartido: 5_000n, neto: 5_000n, esperado: 2_500n },
    { repartido: 20_000n, neto: 20_000n, esperado: 10_000n },
    { repartido: 20_000n, neto: 3_000n, esperado: 3_000n },
  ])('propone nota × repartido ÷ total, sin pasar del neto: $esperado', ({ repartido, neto, esperado }) => {
    const datos = { notaCentavos: 10_000n, repartidoCentavos: repartido, totalCentavos: 20_000n, netoCentavos: neto };

    expect(propuestaDeRebajaDeFlete(datos)).toBe(esperado);
  });
});
