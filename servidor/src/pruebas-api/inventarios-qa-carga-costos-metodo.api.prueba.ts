/**
 * Recorrido de punta a punta con cifras hechas a mano: saldos iniciales → cierre de la carga → compra → costo adicional
 * → salida → deterioro → cambio de método a PEPS → reportes.
 *
 * Saldo inicial 100 lb a Q2.00 (Q200.00); compra 100 lb por Q300.00; promedio = Q500.00 / 200 lb = Q2.50.
 * Flete de Q50.00 (todo absorbido): Q550.00 / 200 lb = Q2.75. Salida de 50 lb = Q137.50, quedan 150 lb y Q412.50.
 * Deterioro (siempre al último día de un mes) al 31 de octubre: 100 lb a Q2.00 con valor neto de Q1.50 = Q50.00. Con PEPS la salida toma la capa vieja: 50 lb a Q2.00
 * = Q100.00 y el inventario es Q450.00 (50 lb a Q2.00 + 100 lb a Q3.50): la diferencia de costo es -Q37.50.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { kardexDe } from './soporte/escenario-de-kardex.js';
import { comprar, costoAdicional, sacar } from './soporte/escenario-de-notas.js';
import { prepararRecepciones, type EscenarioDeRecepciones } from './soporte/escenario-de-recepciones.js';
import { fijarFechaDeInicio, rutaDeCarga } from './soporte/escenario-de-saldos-de-activos.js';
import {
  cargarSaldoInicial,
  datosDeSaldoInicial,
  METODO,
  SALDOS_DE_INVENTARIO,
} from './soporte/escenario-de-saldos-de-inventario.js';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;
let entradaId: string;

const propietario = () => e.cuenta.propietario;
const valorDelKardex = async () => (await kardexDe(propietario(), e.articuloId)).renglones.at(-1);

beforeAll(async () => {
  instalarDestinoFalso();
  e = await prepararRecepciones(entorno, 'qacarga');
});

afterAll(async () => {
  vi.restoreAllMocks();
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

describe('saldos iniciales y cierre de la carga', () => {
  it('rechaza cantidades o costos inválidos y carga el saldo de 100 lb por Q200.00', async () => {
    expect((await fijarFechaDeInicio(e.cuenta, '2026-10-01')).estado).toBe(200);
    const sinMetodo = await propietario().post(SALDOS_DE_INVENTARIO, datosDeSaldoInicial(e, '100', '200.00'));
    expect(sinMetodo.cuerpo.error.codigo).toBe('metodo_de_costeo_sin_elegir');
    expect((await propietario().post(METODO, { metodo: 'promedio_ponderado' })).estado).toBe(200);
    const cero = await propietario().post(SALDOS_DE_INVENTARIO, datosDeSaldoInicial(e, '0', '10.00'));
    const negativo = await propietario().post(SALDOS_DE_INVENTARIO, datosDeSaldoInicial(e, '-5', '10.00'));
    const costoNegativo = await propietario().post(SALDOS_DE_INVENTARIO, datosDeSaldoInicial(e, '5', '-1.00'));
    expect([cero.estado, negativo.estado, costoNegativo.estado]).toEqual([400, 400, 400]);
    await cargarSaldoInicial(propietario(), datosDeSaldoInicial(e, '100', '200.00'));
    const repetido = await propietario().post(SALDOS_DE_INVENTARIO, datosDeSaldoInicial(e, '1', '2.00'));
    expect(repetido.estado).toBeGreaterThanOrEqual(400);
  });

  it('la revisión da Q200.00 y, cerrada la carga, no admite cambios', async () => {
    const revision = (await propietario().get(rutaDeCarga(e.cuenta, 'revision-de-cierre'))).cuerpo;
    expect(JSON.stringify(revision)).toContain('200.00');
    const cerrada = await propietario().post(rutaDeCarga(e.cuenta, 'cerrar'), {});
    expect(cerrada.estado, JSON.stringify(cerrada.cuerpo)).toBe(200);
    const nuevo = await propietario().post(SALDOS_DE_INVENTARIO, datosDeSaldoInicial(e, '1', '1.00'));
    expect(nuevo.cuerpo.error.codigo).toBe('carga_inicial_cerrada');
  });
});

describe('compra, costo adicional y salida', () => {
  it('la compra de 100 lb por Q300.00 deja 200 lb a Q2.50 (Q500.00)', async () => {
    const compra = await comprar(e, e.articuloId, { cantidad: '100', costo: 300, dias: 10 });
    entradaId = compra.entradaId;
    expect(await valorDelKardex()).toMatchObject({ saldoCantidad: '200.0000', saldoValor: '500.00' });
  });

  it('un flete de Q50.00 sin salidas se absorbe completo: Q550.00', async () => {
    const respuesta = await costoAdicional(e, { entradaIds: [entradaId], monto: '50.00', dias: 5 });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.costoTotal).toBe('50.00');
    expect(await valorDelKardex()).toMatchObject({ saldoCantidad: '200.0000', saldoValor: '550.00' });
    const cero = await costoAdicional(e, { entradaIds: [entradaId], monto: '0.00', dias: 5 });
    const negativo = await costoAdicional(e, { entradaIds: [entradaId], monto: '-5.00', dias: 5 });
    expect([cero.estado, negativo.estado]).toEqual([400, 400]);
  });

  it('la salida de 50 lb cuesta Q137.50 y deja 150 lb por Q412.50', async () => {
    const salida = await sacar(e, e.articuloId, { cantidad: '50', dias: 3 });
    expect(salida.estado, JSON.stringify(salida.cuerpo)).toBe(201);
    expect(salida.cuerpo.costoTotal).toBe('137.50');
    expect(await valorDelKardex()).toMatchObject({ saldoCantidad: '150.0000', saldoValor: '412.50' });
  });
});

describe('deterioro', () => {
  it('al 31 de octubre, 100 lb a Q2.00 con valor neto de Q1.50 estiman Q50.00 y no mueven el kardex', async () => {
    const antes = await valorDelKardex();
    const datos = {
      articuloId: e.articuloId,
      fecha: '2026-10-31',
      cantidadEvaluada: '100',
      valorNetoRealizableUnitario: '1.500000',
      monto: null,
      clase: null,
      motivo: 'Producto con baja rotación',
    };
    const respuesta = await propietario().post('/api/inventarios/deterioros', datos);
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({ monto: '50.00', clase: 'deterioro', estimacionVigente: '50.00' });
    expect(await valorDelKardex()).toEqual(antes);
    const sinMotivo = await propietario().post('/api/inventarios/deterioros', { ...datos, motivo: '' });
    expect(sinMotivo.estado).toBe(400);
  });
});

describe('cambio de método a PEPS', () => {
  it('recalcula la salida a Q100.00 y el inventario queda en Q450.00', async () => {
    const cambio = await propietario().post('/api/inventarios/metodo-de-costeo/cambiar', {
      metodo: 'peps',
      autorizacionSatNumero: 'SAT-2025-0042',
      autorizacionSatFecha: '2025-03-10',
      motivo: 'Resolución 42',
    });
    expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBe(200);
    const renglones = (await kardexDe(propietario(), e.articuloId)).renglones as Array<Record<string, string>>;
    expect(renglones.find((r) => r.tipo === 'salida')).toMatchObject({ costoTotal: '-100.00' });
    expect(await valorDelKardex()).toMatchObject({ saldoCantidad: '150.0000', saldoValor: '450.00' });
  });

  it('el reporte de existencias valuadas muestra Q450.00', async () => {
    const reporte = await propietario().get(`/api/inventarios/reportes/existencias-valuadas?corte=${HOY}`);
    expect(reporte.estado, JSON.stringify(reporte.cuerpo)).toBe(200);
    expect(JSON.stringify(reporte.cuerpo)).toContain('450.00');
  });
});
