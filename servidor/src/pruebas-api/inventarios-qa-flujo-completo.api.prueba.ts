/**
 * Recorrido de punta a punta de Inventarios con cifras hechas a mano: factura del libro → por recibir → recepción
 * (parcial y completa) → salida → traslado con tránsito → conteo → ajuste → cierre del mes → reportes.
 *
 * Costo: Q1,000.00 por 500 lb = Q2.00 la libra (promedio ponderado).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { cuadreDelKardex } from './soporte/cuadre-del-kardex.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY, instalarDestinoFalso } from './soporte/escenario-de-documentos.js';
import { aprobarAjuste } from './soporte/escenario-de-ajustes.js';
import { cerrarMes, fotoDelMes, renglonesDeFoto, reabrirMes } from './soporte/escenario-de-cierres.js';
import { abrirConteo, cerrarConteo, contar } from './soporte/escenario-de-conteos.js';
import { crearBodega, kardexDe, salida } from './soporte/escenario-de-kardex.js';
import {
  prepararRecepciones,
  porRecibir,
  recibir,
  registrarDocumento,
  renglonDeRecepcion,
  type EscenarioDeRecepciones,
} from './soporte/escenario-de-recepciones.js';
import {
  existenciasPorBodega,
  fijarTransito,
  recibir as recibirTraslado,
  trasladar,
} from './soporte/escenario-de-traslados.js';

const entorno = usarEntornoApi();
let e: EscenarioDeRecepciones;
let bodega2: string;
let aprobador: ClienteApi;
const periodo = `${HOY.slice(0, 7)}-01`;

const propietario = () => e.cuenta.propietario;

beforeAll(async () => {
  instalarDestinoFalso();
  e = await prepararRecepciones(entorno, 'qaflujo');
  bodega2 = await crearBodega(propietario());
  aprobador = await crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Aprueba qaflujo',
    apellidos: 'Ajustes',
    permisos: ['inventarios.ajustes.ver', 'inventarios.ajustes.aprobar', 'inventarios.bodegas.ver-todas'],
  });
});

afterAll(async () => {
  vi.restoreAllMocks();
  expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
});

describe('del libro de compras al cierre', () => {
  let lineaId: string;

  it('la factura entra a por recibir con su costo sin IVA', async () => {
    const factura = await registrarDocumento(e);
    lineaId = factura.lineaIds[0]!;
    const lineas = await porRecibir(e);
    expect(lineas.find((l) => l.lineaId === lineaId)).toMatchObject({ costo: '1000.00' });
  });

  it('recibir 300 lb por Q600.00 deja pendiente el resto; el monto no puede pasar de lo pendiente', async () => {
    const parcial = await recibir(e, [renglonDeRecepcion(e, lineaId, { cantidad: '300', monto: '600.00' })]);
    expect(parcial.estado, JSON.stringify(parcial.cuerpo)).toBe(201);
    const resto = (await porRecibir(e)).find((l) => l.lineaId === lineaId)!;
    expect(resto).toBeDefined();
    const demasiado = await recibir(e, [renglonDeRecepcion(e, lineaId, { cantidad: '200', monto: '400.01' })]);
    expect(demasiado.estado).toBeGreaterThanOrEqual(400);
    const cero = await recibir(e, [renglonDeRecepcion(e, lineaId, { cantidad: '0', monto: '400.00' })]);
    expect(cero.estado).toBe(400);
    const negativa = await recibir(e, [renglonDeRecepcion(e, lineaId, { cantidad: '-5', monto: '400.00' })]);
    expect(negativa.estado).toBe(400);
  });

  it('recibir el resto cierra la línea y el costo unitario queda en Q2.00', async () => {
    const resto = await recibir(e, [renglonDeRecepcion(e, lineaId, { cantidad: '200', monto: '400.00' })]);
    expect(resto.estado, JSON.stringify(resto.cuerpo)).toBe(201);
    expect((await porRecibir(e)).find((l) => l.lineaId === lineaId)).toBeUndefined();
    const kardex = await kardexDe(propietario(), e.articuloId);
    expect(kardex.renglones.at(-1)).toMatchObject({ saldoCantidad: '500.0000', saldoValor: '1000.00' });
  });

  it('salida de 100 lb: costo Q200.00, quedan 400 lb por Q800.00', async () => {
    const respuesta = await salida(propietario(), e, {
      bodegaId: e.bodegaId,
      fecha: HOY,
      renglones: [{ articuloId: e.articuloId, cantidad: '100' }],
    });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo.costoTotal).toBe('200.00');
    const sobrante = await salida(propietario(), e, {
      bodegaId: e.bodegaId,
      fecha: HOY,
      renglones: [{ articuloId: e.articuloId, cantidad: '400.0001' }],
    });
    expect(sobrante.estado).toBe(422);
    const cero = await salida(propietario(), e, {
      bodegaId: e.bodegaId,
      fecha: HOY,
      renglones: [{ articuloId: e.articuloId, cantidad: '0' }],
    });
    expect(cero.estado).toBe(400);
  });

  it('traslado con tránsito: 100 lb viajan a Q200.00 y al recibir llegan a la otra bodega', async () => {
    await fijarTransito(entorno, e, true);
    const traslado = await trasladar(propietario(), {
      origen: e.bodegaId,
      destino: bodega2,
      fecha: HOY,
      renglones: [{ articuloId: e.articuloId, cantidad: '100' }],
    });
    expect(traslado.estado, JSON.stringify(traslado.cuerpo)).toBe(201);
    expect(traslado.cuerpo).toMatchObject({ estadoDeTraslado: 'en_transito', costoTotal: '200.00' });
    expect(await existenciasPorBodega(propietario(), e.articuloId)).toMatchObject({ [e.bodegaId]: '300.0000' });
    const mismaBodega = await trasladar(propietario(), {
      origen: e.bodegaId,
      destino: e.bodegaId,
      fecha: HOY,
      renglones: [{ articuloId: e.articuloId, cantidad: '1' }],
    });
    expect(mismaBodega.estado).toBe(422);
    const llegada = await recibirTraslado(propietario(), traslado.cuerpo.id);
    expect(llegada.estado, JSON.stringify(llegada.cuerpo)).toBe(200);
    const doble = await recibirTraslado(propietario(), traslado.cuerpo.id);
    expect(doble.estado).toBeGreaterThanOrEqual(400);
    expect(await existenciasPorBodega(propietario(), e.articuloId)).toEqual({
      [e.bodegaId]: '300.0000',
      [bodega2]: '100.0000',
    });
  });

  it('conteo de la bodega 1: contar 295 deja un faltante de 5 lb (Q10.00) que el ajuste aprobado aplica', async () => {
    const conteo = (await abrirConteo(propietario(), e.bodegaId, { fecha: HOY })).cuerpo;
    expect(conteo.lineas.find((l: { articuloId: string }) => l.articuloId === e.articuloId)).toMatchObject({
      existenciaTeorica: '300.0000',
    });
    const negativo = await contar(propietario(), conteo.id, { articuloId: e.articuloId, contado: '-1' });
    expect(negativo.estado).toBe(400);
    expect((await contar(propietario(), conteo.id, { articuloId: e.articuloId, contado: '295' })).estado).toBe(200);
    const cerrado = await cerrarConteo(propietario(), conteo.id);
    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);
    const ajuste = (await propietario().get(`/api/inventarios/ajustes/${cerrado.cuerpo.ajusteId}`)).cuerpo;
    expect(ajuste.estado).toBe('por_aprobar');
    expect(ajuste.lineas[0]).toMatchObject({ cantidad: '-5.0000' });
    const aprobado = await aprobarAjuste(aprobador, ajuste.id);
    expect(aprobado.estado, JSON.stringify(aprobado.cuerpo)).toBe(200);
    expect((await existenciasPorBodega(propietario(), e.articuloId))[e.bodegaId]).toBe('295.0000');
  });

  it('el mes se cierra con 395 lb por Q790.00 y no admite documentos con fecha del mes cerrado', async () => {
    const cerrado = await cerrarMes(propietario(), periodo);
    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);
    const total = (await renglonesDeFoto(propietario(), periodo)).reduce((suma, r) => suma + Number(r.valor), 0);
    expect(total).toBeCloseTo(790, 2);
    const nueva = await salida(propietario(), e, {
      bodegaId: e.bodegaId,
      fecha: HOY,
      renglones: [{ articuloId: e.articuloId, cantidad: '1' }],
    });
    expect(nueva.estado).toBeGreaterThanOrEqual(400);
    expect((await fotoDelMes(propietario(), periodo)).estado).toBe(200);
    expect((await reabrirMes(propietario(), periodo)).estado).toBe(200);
  });

  it('el reporte de existencias valuadas suma Q790.00 y el cuadre del kardex está en cero', async () => {
    const reporte = await propietario().get(`/api/inventarios/reportes/existencias-valuadas?corte=${HOY}`);
    expect(reporte.estado, JSON.stringify(reporte.cuerpo)).toBe(200);
    expect(JSON.stringify(reporte.cuerpo)).toContain('790.00');
    expect(await cuadreDelKardex(e.cuenta.empresaId)).toEqual([]);
  });
});
