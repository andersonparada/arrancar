import { describe, expect, it } from 'vitest';
import { RepartoInvalido } from './costeo/errores.js';
import {
  planDeCostoAdicional,
  type CostoAdicionalEscrito,
  type EntradaElegida,
  type EntradaPesable,
} from './costo-adicional.js';
import { DocumentoInvalido } from './errores-de-kardex.js';

/** Una entrada de recepción: cantidad en diezmilésimas, costo en centavos y peso en diezmilésimas de kg por unidad. */
const entrada = (
  movimientoId: string,
  {
    cantidad,
    costoTotal,
    peso = null,
    fecha = '2026-09-01',
  }: Partial<EntradaPesable> & { cantidad: bigint; costoTotal: bigint } & { peso?: bigint | null },
): EntradaPesable => ({
  movimientoId,
  articuloId: `art-${movimientoId}`,
  articuloNombre: `Artículo ${movimientoId}`,
  fecha,
  cantidad,
  costoTotal,
  pesoKgPorUnidadBase: peso,
});

const elegida = (e: EntradaPesable, parteManual: bigint | null = null): EntradaElegida => ({ entrada: e, parteManual });

const e1 = entrada('e1', { cantidad: 100_0000n, costoTotal: 20_000n, peso: 1_0000n });
const e2 = entrada('e2', { cantidad: 50_0000n, costoTotal: 10_000n, peso: 4_0000n });

const costo = (cambios: Partial<CostoAdicionalEscrito> = {}): CostoAdicionalEscrito => ({
  fecha: '2026-09-20',
  origen: { tipo: 'soporte', soporte: 'DUCA 26-0000123' },
  montoCentavos: 3_000n,
  base: 'valor',
  observaciones: null,
  entradas: [elegida(e1), elegida(e2)],
  ...cambios,
});

const partes = (cambios?: Partial<CostoAdicionalEscrito>) =>
  planDeCostoAdicional(costo(cambios)).renglones.map((r) => [r.movimientoDeOrigenId, r.reparto?.parte]);

describe('plan de un costo adicional', () => {
  it('es un documento de solo valor, sin bodega, con el soporte escrito y sin factura', () => {
    const plan = planDeCostoAdicional(costo());

    expect(plan).toMatchObject({
      clase: 'costo_adicional',
      bodegaId: null,
      documentoDeCompraId: null,
      soporte: 'DUCA 26-0000123',
    });
    expect(plan.renglones[0]).toMatchObject({ cantidad: 0n, lineaDeCompraId: null, loteId: null });
  });

  it('con una línea del libro lleva la factura y la línea y ningún soporte', () => {
    const plan = planDeCostoAdicional(
      costo({ origen: { tipo: 'linea', documentoDeCompraId: 'f1', lineaDeCompraId: 'ln1' } }),
    );

    expect(plan).toMatchObject({ documentoDeCompraId: 'f1', soporte: null });
    expect(plan.renglones.every((r) => r.lineaDeCompraId === 'ln1')).toBe(true);
  });

  it('reparte en positivo por el valor de las entradas y la suma es exacta', () => {
    expect(partes()).toEqual([
      ['e1', 2_000n],
      ['e2', 1_000n],
    ]);
  });

  it('reparte por la cantidad', () => {
    expect(partes({ base: 'cantidad', montoCentavos: 3_001n })).toEqual([
      ['e1', 2_001n],
      ['e2', 1_000n],
    ]);
  });

  it('reparte por el peso total de cada entrada (cantidad por peso de su unidad)', () => {
    // e1 pesa 100 kg y e2 200 kg: un tercio y dos tercios.
    expect(partes({ base: 'peso' })).toEqual([
      ['e1', 1_000n],
      ['e2', 2_000n],
    ]);
  });

  it('por peso exige que cada artículo lo tenga', () => {
    const sinPeso = entrada('e3', { cantidad: 10_0000n, costoTotal: 1_000n });

    expect(() => planDeCostoAdicional(costo({ base: 'peso', entradas: [elegida(e1), elegida(sinPeso)] }))).toThrow(
      /Artículo e3 no tiene peso/,
    );
  });

  it('a mano usa las partes escritas, que deben sumar el monto', () => {
    const manual = costo({ base: 'manual', entradas: [elegida(e1, 500n), elegida(e2, 2_500n)] });

    expect(planDeCostoAdicional(manual).renglones.map((r) => r.reparto?.parte)).toEqual([500n, 2_500n]);
    expect(() => planDeCostoAdicional({ ...manual, montoCentavos: 3_001n })).toThrow(DocumentoInvalido);
    expect(() => planDeCostoAdicional({ ...manual, entradas: [elegida(e1, 3_000n), elegida(e2, 0n)] })).toThrow(
      DocumentoInvalido,
    );
  });

  it('el redondeo queda en el último renglón y nunca se pierde un centavo', () => {
    const tres = ['a', 'b', 'c'].map((id) => elegida(entrada(id, { cantidad: 10_0000n, costoTotal: 1_000n })));

    const suma = planDeCostoAdicional(costo({ montoCentavos: 1_000n, entradas: tres })).renglones.reduce(
      (total, r) => total + r.reparto!.parte,
      0n,
    );

    expect(suma).toBe(1_000n);
  });

  it('rechaza un monto que no es positivo, sin entradas, repetidas o con una fecha anterior a ellas', () => {
    expect(() => planDeCostoAdicional(costo({ montoCentavos: 0n }))).toThrow(DocumentoInvalido);
    expect(() => planDeCostoAdicional(costo({ entradas: [] }))).toThrow(DocumentoInvalido);
    expect(() => planDeCostoAdicional(costo({ entradas: [elegida(e1), elegida(e1)] }))).toThrow(/repetirse/);
    expect(() => planDeCostoAdicional(costo({ fecha: '2026-08-31' }))).toThrow(/anterior/);
  });

  it('exige el soporte cuando no hay línea', () => {
    expect(() => planDeCostoAdicional(costo({ origen: { tipo: 'soporte', soporte: '  ' } }))).toThrow(/Soporte/);
  });

  it('si la base suma cero no hay a quién repartir', () => {
    const vacia = entrada('v', { cantidad: 10_0000n, costoTotal: 0n });

    expect(() => planDeCostoAdicional(costo({ entradas: [elegida(vacia)] }))).toThrow(RepartoInvalido);
  });
});
