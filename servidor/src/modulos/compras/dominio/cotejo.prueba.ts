import { describe, expect, it } from 'vitest';
import {
  cotejarLinea,
  efectoDeLasNotas,
  estadoDelCotejo,
  excesoDeLaOrden,
  SIN_FACTURAR,
  type Facturado,
  type LineaPorCotejar,
  type Tolerancias,
} from './cotejo.js';

const UNIDADES = 10_000n;
const TOLERANCIAS: Tolerancias = {
  porcentajeDePrecio: 200n,
  porLinea: 10_000n,
  porOrden: 30_000n,
  porcentajeDeCantidad: 0n,
  seIgnora: 100n,
};

/** 40 sacos pactados a Q280. */
const linea = (recibidos: bigint, facturado: Partial<Facturado>, cambios: Partial<LineaPorCotejar> = {}) => ({
  pedida: 40n * UNIDADES,
  pactado: 1_120_000n,
  recibida: recibidos * UNIDADES,
  facturado: { ...SIN_FACTURAR, ...facturado },
  impedimento: null,
  ...cambios,
});

const facturados = (sacos: bigint, centavos: bigint) => ({ cantidad: sacos * UNIDADES, total: centavos });

describe('cotejo de una línea', () => {
  it('el ejemplo del diseño: Q590 de sacos que no llegaron y Q570 de precio', () => {
    const cotejo = cotejarLinea(linea(38n, facturados(40n, 1_180_000n)), TOLERANCIAS);

    expect(cotejo.diferencias).toEqual([
      { clase: 'cantidad', monto: 59_000n },
      { clase: 'precio', monto: 57_000n },
    ]);
    expect(cotejo.porPedir).toBe(116_000n);
  });

  it('una nota por precio deja solo lo de la cantidad', () => {
    const conNota = { ...facturados(40n, 1_180_000n), totalDeNotas: 57_000n };

    const cotejo = cotejarLinea(linea(38n, conNota), TOLERANCIAS);

    expect(cotejo.diferencias).toEqual([{ clase: 'cantidad', monto: 59_000n }]);
  });

  it('la tolerancia es el menor entre 2 % y Q100, y hasta Q1 se ignora', () => {
    const enElLimite = cotejarLinea(linea(40n, facturados(40n, 1_130_000n)), TOLERANCIAS);
    const pasado = cotejarLinea(linea(40n, facturados(40n, 1_130_001n)), TOLERANCIAS);
    const chica = cotejarLinea(linea(40n, facturados(40n, 4_100n), { pactado: 4_000n }), TOLERANCIAS);

    expect(enElLimite.diferencias).toEqual([]);
    expect(pasado.diferencias).toEqual([{ clase: 'precio', monto: 10_001n }]);
    expect(chica.diferencias).toEqual([]);
  });

  it('facturado sin que llegara nada dice «sin recibir», y un precio menor solo se informa', () => {
    const sinNada = cotejarLinea(linea(0n, facturados(40n, 1_120_000n)), TOLERANCIAS);
    const barata = cotejarLinea(linea(40n, facturados(40n, 1_000_000n)), TOLERANCIAS);

    expect(sinNada.diferencias).toEqual([{ clase: 'sin_recibir', monto: 1_120_000n }]);
    expect(barata).toMatchObject({ diferencias: [], precioMenor: true });
  });

  it('un precio menor no rebaja lo que cobran y no llegó', () => {
    const aQ275 = cotejarLinea(linea(38n, facturados(40n, 1_100_000n)), TOLERANCIAS);
    const aQ260 = cotejarLinea(linea(38n, facturados(40n, 1_040_000n)), TOLERANCIAS);

    expect(aQ275).toMatchObject({ porPedir: 55_000n, precioMenor: true });
    expect(aQ275.diferencias).toEqual([{ clase: 'cantidad', monto: 55_000n }]);
    expect(aQ260).toMatchObject({ porPedir: 52_000n, precioMenor: true });
    expect(aQ260.diferencias).toEqual([{ clase: 'cantidad', monto: 52_000n }]);
  });

  it('una nota por el valor de lo que no llegó la deja cubierta, y lo que falte después sí cuenta', () => {
    const conNota = { ...facturados(40n, 1_040_000n), totalDeNotas: 52_000n };

    const cubierta = cotejarLinea(linea(38n, conNota), TOLERANCIAS);
    const faltanMas = cotejarLinea(linea(36n, conNota), TOLERANCIAS);

    expect(cubierta.porPedir).toBe(0n);
    expect(faltanMas.porPedir).toBe(52_000n);
  });

  it('sin precio pactado no se puede comprobar y nunca dice que coincide', () => {
    const cotejo = cotejarLinea(linea(40n, facturados(40n, 1n), { pactado: null }), TOLERANCIAS);

    expect(cotejo.impedimento).toBe('sin_precio');
    expect(estadoDelCotejo(0, 1)).toBe('no_se_pudo_comprobar');
  });

  it('la orden completa tiene su tope de Q300 aunque cada línea pase', () => {
    const deMas = cotejarLinea(linea(40n, facturados(40n, 1_129_000n)), TOLERANCIAS);

    expect(excesoDeLaOrden([deMas, deMas, deMas], TOLERANCIAS)).toBeNull();
    expect(excesoDeLaOrden([deMas, deMas, deMas, deMas], TOLERANCIAS)).toEqual({ clase: 'precio', monto: 36_000n });
  });
});

describe('notas de crédito por cantidad', () => {
  const nota = (con: bigint, sin: bigint): Facturado => ({
    ...SIN_FACTURAR,
    cantidad: 40n * UNIDADES,
    devueltaConReposicion: con * UNIDADES,
    devueltaSinReposicion: sin * UNIDADES,
  });

  it('por lo que nunca llegó no quita nada de lo recibido; si no se repone, ya no se espera', () => {
    expect(efectoDeLasNotas(38n * UNIDADES, nota(0n, 2n))).toEqual({
      recibida: 38n * UNIDADES,
      recibidaDeLaOrden: 38n * UNIDADES,
      noEsperada: 2n * UNIDADES,
      facturada: 38n * UNIDADES,
    });
  });

  it('lo que regresó y van a reponer vuelve a quedar pendiente', () => {
    expect(efectoDeLasNotas(40n * UNIDADES, nota(2n, 0n))).toMatchObject({
      recibida: 38n * UNIDADES,
      recibidaDeLaOrden: 38n * UNIDADES,
    });
    expect(efectoDeLasNotas(40n * UNIDADES, nota(0n, 2n))).toMatchObject({ recibidaDeLaOrden: 40n * UNIDADES });
  });
});
