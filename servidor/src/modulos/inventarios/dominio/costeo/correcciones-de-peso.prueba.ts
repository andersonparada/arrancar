import { describe, expect, it } from 'vitest';
import { recalcularConCorrecciones } from './correcciones-de-peso.js';
import { ExistenciaNegativa } from './errores.js';
import type { MetodoDeCosteo, MovimientoDeCosto } from './tipos.js';

const HOY = '2026-03-20';
const LOTE = '2026-03-02';
const libras = (n: number) => BigInt(Math.round(n * 10_000));
const quetzales = (n: number) => BigInt(Math.round(n * 100));

let secuencia = 0;
const mover = (id: string, datos: Partial<MovimientoDeCosto> & Pick<MovimientoDeCosto, 'tipo'>): MovimientoDeCosto => ({
  ...{ id, fecha: LOTE, secuencia: (secuencia += 1), cantidad: 0n, valor: 0n },
  ...datos,
});
const entrada = (id: string, [cantidad, valor]: [number, number], fecha = LOTE) =>
  mover(id, { tipo: 'entrada', fecha, cantidad: libras(cantidad), valor: quetzales(valor) });
const salida = (id: string, cantidad: number, fecha = '2026-03-05') =>
  mover(id, { tipo: 'salida', fecha, cantidad: libras(cantidad) });

interface Correccion {
  documento?: string;
  entradaId?: string;
  fecha: string;
  /** Lo que de verdad entró menos lo anotado. */
  diferencia: number;
  costo: number;
  parte: number;
}

function correccion({ documento = 'c1', entradaId = 'lote', fecha, diferencia, costo, parte }: Correccion) {
  const propio = (cantidad: bigint, monto: bigint) => ({ documentoId: documento, entradaId, cantidad, costo: monto });
  const signo = diferencia > 0 ? 1n : -1n;
  const valor = () =>
    mover(`${documento}-valor`, {
      ...{ tipo: 'valor' as const, fecha, deCorreccion: true },
      reparto: { entradaId, parte: quetzales(parte) },
      correccion: propio(0n, 0n),
    });
  const cantidad = () =>
    mover(`${documento}-cantidad`, {
      ...{ tipo: diferencia > 0 ? ('entrada' as const) : ('salida' as const), fecha, deCorreccion: true },
      cantidad: libras(Math.abs(diferencia)),
      valor: diferencia > 0 ? quetzales(costo) : 0n,
      correccion: propio(libras(diferencia), signo * quetzales(costo)),
    });
  if (diferencia === 0) return [valor()];
  return diferencia > 0 ? [cantidad(), valor()] : [valor(), cantidad()];
}

function recorrer(movimientos: MovimientoDeCosto[], metodo: MetodoDeCosteo = 'promedio_ponderado') {
  const recorrido = recalcularConCorrecciones(movimientos, [{ desde: '0000-01-01', metodo }]);
  const de = (id: string) => recorrido.resultados.find((r) => r.id === id)!;
  const ultimo = recorrido.resultados.at(-1)!;
  const porSalida = (id: string) =>
    Object.fromEntries((de(id).porSalida ?? []).map((p) => [p.salidaId, Number(p.monto) / 100]));
  return {
    ...{ recorrido, de, porSalida },
    saldo: [Number(ultimo.saldoCantidad) / 10_000, Number(ultimo.saldoValor) / 100],
    costo: (id: string) => Number(de(id).costo) / 100,
  };
}

/** Lote de 50 lb a Q1,000.00 del que eran 45: salen 5 lb a Q111.11 y el valor sube Q111.11. */
const DE_MAS = { diferencia: -5, costo: 111.11, parte: 111.11 };
/** Lote de 45 lb a Q1,000.00 del que eran 50: entran 5 lb a Q100.00. */
const DE_MENOS = { diferencia: 5, costo: 100, parte: -100 };

describe('corrección de peso: mes abierto (con la fecha del lote)', () => {
  it('de más: la venta se recalcula a 444.44 y quedan 25 lb por 555.56', () => {
    const r = recorrer([entrada('lote', [50, 1000]), salida('venta', 20), ...correccion({ fecha: LOTE, ...DE_MAS })]);
    expect(r.costo('venta')).toBe(444.44);
    expect(r.saldo).toEqual([25, 555.56]);
    expect(r.porSalida('c1-valor')).toEqual({});
  });

  it('de menos: la venta baja a 400.00 y quedan 30 lb por 600.00', () => {
    const r = recorrer([entrada('lote', [45, 1000]), salida('venta', 20), ...correccion({ fecha: LOTE, ...DE_MENOS })]);
    expect(r.costo('venta')).toBe(400);
    expect(r.saldo).toEqual([30, 600]);
  });
});

describe('corrección de peso: mes cerrado (con fecha de hoy)', () => {
  const previas = (cantidad = 50) => entrada('previa', [cantidad, cantidad * 10], '2026-03-01');

  it.each([
    { caso: 'de más', anotado: 50, cambio: DE_MAS, aLaVenta: 44.44, saldo: [25, 555.56] },
    { caso: 'de menos', anotado: 45, cambio: DE_MENOS, aLaVenta: -44.44, saldo: [30, 600] },
  ])('$caso sin otra existencia: las cifras del contador', ({ anotado, cambio, aLaVenta, saldo }) => {
    const r = recorrer([
      entrada('lote', [anotado, 1000]),
      salida('venta', 20),
      ...correccion({ fecha: HOY, ...cambio }),
    ]);
    expect(r.porSalida('c1-valor')).toEqual({ venta: aLaVenta });
    expect(r.saldo).toEqual(saldo);
  });

  it('con existencia de otros lotes va a la venta lo exacto: 15.79 y no 22.22', () => {
    const r = recorrer([
      ...[previas(), entrada('lote', [50, 1000]), salida('venta', 20)],
      ...correccion({ fecha: HOY, ...DE_MAS }),
    ]);
    expect(r.porSalida('c1-valor')).toEqual({ venta: 15.79 });
    expect(r.saldo).toEqual([75, 1184.21]);
  });

  it('con mucha existencia previa no infla el costo de lo vendido', () => {
    const cambio = { diferencia: -45, costo: 900, parte: 900 };
    const r = recorrer([
      ...[previas(500), entrada('lote', [50, 1000]), salida('venta', 20)],
      ...correccion({ fecha: HOY, ...cambio }),
    ]);
    expect(r.porSalida('c1-valor')).toEqual({ venta: 19.44 });
  });

  it('vendidas 95 de las 100 que quedan en 95 no se rechaza: quedan 0 lb por 0.00', () => {
    const r = recorrer([
      ...[previas(), entrada('lote', [50, 1000]), salida('venta', 95)],
      ...correccion({ fecha: HOY, ...DE_MAS }),
    ]);
    expect(r.porSalida('c1-valor')).toEqual({ venta: 75 });
    expect(r.saldo).toEqual([0, 0]);
  });

  it('se rechaza solo si de verdad faltan libras', () => {
    const movimientos = [entrada('lote', [50, 1000]), salida('venta', 48), ...correccion({ fecha: HOY, ...DE_MAS })];
    expect(() => recorrer(movimientos)).toThrow(ExistenciaNegativa);
  });
});

describe('correcciones sucesivas y ajustes posteriores', () => {
  const base = () => [entrada('lote', [50, 1000]), salida('venta', 20), ...correccion({ fecha: HOY, ...DE_MAS })];

  it('50 a 45 y luego a 47 da lo exacto', () => {
    // Lo vigente es 45 lb por 1,000.00: entran 2 lb a 42.55.
    const otra = { documento: 'c2', fecha: HOY, diferencia: 2, costo: 42.55, parte: -42.55 };
    const r = recorrer([...base(), ...correccion(otra)]);
    expect(r.saldo).toEqual([27, 574.47]);
    expect(r.porSalida('c2-valor')).toEqual({ venta: -18.91 });
  });

  it('volver a 50 deja 600.00 y 400.00 al centavo', () => {
    const otra = { documento: 'c2', fecha: HOY, diferencia: 5, costo: 100, parte: -100 };
    const r = recorrer([...base(), ...correccion(otra)]);
    expect(r.saldo).toEqual([30, 600]);
    expect(r.porSalida('c2-valor')).toEqual({ venta: -44.44 });
  });

  it('un costo posterior usa la fracción corregida: 50.00 al inventario', () => {
    const anteriores = base();
    const flete = mover('flete', { tipo: 'valor', fecha: HOY, reparto: { entradaId: 'lote', parte: quetzales(90) } });
    const r = recorrer([...anteriores, flete]);
    expect(r.costo('flete')).toBe(50);
    expect(r.porSalida('flete')).toEqual({ venta: 40 });
  });

  it('un corte que no cambió de peso reparte con lo vendido', () => {
    const cambio = { fecha: HOY, diferencia: 0, costo: 0, parte: 67.26 };
    const r = recorrer([entrada('lote', [115, 3069.88]), salida('venta', 50), ...correccion(cambio)]);
    expect(r.porSalida('c1-valor')).toEqual({ venta: 29.24 });
    expect(r.costo('c1-valor')).toBe(38.02);
  });

  it('una devolución de la venta corregida netea su parte', () => {
    const devolucion = mover('devolucion', {
      ...{ tipo: 'entrada' as const, fecha: '2026-03-06', cantidad: libras(10), valor: quetzales(200) },
      devolucionDeVenta: { salidaId: 'venta' },
      enOrdenDeSalida: true,
    });
    const r = recorrer([
      entrada('lote', [50, 1000]),
      salida('venta', 20),
      devolucion,
      ...correccion({ fecha: HOY, ...DE_MAS }),
    ]);
    expect(r.porSalida('c1-valor')).toEqual({ venta: 22.22 });
    expect(r.saldo).toEqual([35, 777.78]);
  });
});

describe('corrección de peso con PEPS', () => {
  const lotes = () => [entrada('lote', [50, 1000]), entrada('otro', [50, 1250], '2026-03-03'), salida('venta', 48)];

  it.each([LOTE, HOY])('de más: la venta pasa de 960.00 a 1,075.00 (con fecha %s)', (fecha) => {
    const r = recorrer([...lotes(), ...correccion({ fecha, ...DE_MAS })], 'peps');
    const puesto = r.porSalida('c1-valor').venta ?? 0;
    expect(r.costo('venta') + puesto).toBe(1075);
    expect(r.saldo).toEqual([47, 1175]);
  });

  it('de menos: las libras van a la capa del lote, con su fecha', () => {
    const r = recorrer(
      [
        entrada('lote', [45, 1000]),
        entrada('otro', [50, 1250], '2026-03-03'),
        salida('venta', 20),
        ...correccion({ fecha: HOY, ...DE_MENOS }),
      ],
      'peps',
    );
    expect(r.porSalida('c1-valor')).toEqual({ venta: -44.44 });
    const capa = r.recorrido.capas!.find((c) => c.id === 'lote')!;
    expect([capa.cantidadRestante, capa.valorRestante]).toEqual([libras(30), quetzales(600)]);
  });
});
