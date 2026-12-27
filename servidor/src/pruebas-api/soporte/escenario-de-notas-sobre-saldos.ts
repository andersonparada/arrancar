/**
 * Los pasos de las pruebas de las notas sobre el saldo inicial y sobre un flete (INV-5e): la empresa opera desde el 1
 * de enero de 2026, con el saldo inicial cargado y la factura descartada porque ya estaba en él.
 */
import { expect } from 'vitest';
import { descartar } from './escenario-de-causa-del-descarte.js';
import { comoPropietario } from './consultas-de-propietario.js';
import { HOY } from './escenario-de-documentos.js';
import type { EscenarioDeHechosDeInventarios } from './escenario-de-hechos-de-inventarios.js';
import { crearArticulo, salida } from './escenario-de-kardex.js';
import {
  lineaDeInventario,
  recibir,
  registrarDocumento,
  renglonDeRecepcion,
  RUTA_COSTOS_ADICIONALES,
  RUTA_DEVOLUCIONES,
  RUTA_REBAJAS,
} from './escenario-de-recepciones.js';
import { cargarSaldoInicial, datosDeSaldoInicial, METODO } from './escenario-de-saldos-de-inventario.js';

/** Emitida antes del inicio: registrada en su momento, con su IVA como crédito. */
export const ANTES = { fechaEmision: '2025-12-20', fechaRecepcion: '2025-12-20' };

export async function elegirMetodo(h: EscenarioDeHechosDeInventarios, metodo: 'peps' | 'promedio_ponderado') {
  const respuesta = await h.propietario.post(METODO, { metodo });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}

/** Un artículo nuevo con su renglón de saldo inicial; devuelve el artículo y el movimiento. */
export async function articuloConSaldo(h: EscenarioDeHechosDeInventarios, cantidad: string, costo: string) {
  const articuloId = await crearArticulo(h.propietario, h.e.referencias);
  const datos = datosDeSaldoInicial({ articuloId, bodegaId: h.e.bodegaId }, cantidad, costo);
  const saldo = await cargarSaldoInicial(h.propietario, datos);
  return { articuloId, saldoId: saldo.id as string };
}

/** Saca `cantidad` del artículo hoy, a gasto. */
export async function sacar(h: EscenarioDeHechosDeInventarios, articuloId: string, cantidad: string) {
  const datos = { bodegaId: h.e.bodegaId, fecha: HOY, renglones: [{ articuloId, cantidad }] };
  const respuesta = await salida(h.propietario, h.e, datos);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}

/** Una factura anterior al inicio, descartada porque ya estaba en los saldos iniciales, con su nota de crédito. */
export async function facturaEnSaldos(
  h: EscenarioDeHechosDeInventarios,
  { total = '112.00', marcada = true, extra = {} as Record<string, unknown> } = {},
) {
  const factura = await registrarDocumento(h.e, { ...ANTES, ...extra });
  await descartar(h, factura.lineaIds[0]!, 'saldos_iniciales');
  const nota = await registrarDocumento(h.e, {
    ...{ tipo: 'nota_de_credito', serie: 'N', ...ANTES, ...extra, documentoAfectadoId: factura.documentoId },
    lineas: [lineaDeInventario(h.e, total, { esInventario: marcada })],
  });
  const ids = { facturaId: factura.documentoId, lineaDeFactura: factura.lineaIds[0]! };
  return { ...ids, notaId: nota.documentoId, lineaId: nota.lineaIds[0]! };
}

export interface Rebaja {
  monto: string;
  sobre?: unknown;
}

export const pedirRebaja = (h: EscenarioDeHechosDeInventarios, lineaId: string, { monto, sobre }: Rebaja) =>
  h.propietario.post(RUTA_REBAJAS, { fecha: HOY, lineaId, monto, ...(sobre ? { sobre } : {}) });

export async function rebajar(h: EscenarioDeHechosDeInventarios, lineaId: string, datos: Rebaja) {
  const respuesta = await pedirRebaja(h, lineaId, datos);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string; avisos: string[] };
}

export const sobreSaldos = (...movimientoIds: string[]) => ({ tipo: 'saldos_iniciales', movimientoIds });
export const sobreFlete = (lineaId: string) => ({ tipo: 'costo_adicional', lineaId });

export const pedirDevolucion = (
  h: EscenarioDeHechosDeInventarios,
  lineaId: string,
  datos: { movimientoId: string; cantidad: string; montoDeLaNota?: string },
) =>
  h.propietario.post(RUTA_DEVOLUCIONES, {
    fecha: HOY,
    lineaId,
    ...(datos.montoDeLaNota ? { montoDeLaNota: datos.montoDeLaNota } : {}),
    renglones: [{ movimientoDeEntradaId: datos.movimientoId, cantidad: datos.cantidad }],
  });

/** Cantidad y valor del artículo en el kardex, como texto de la base. */
export async function existenciaDe(articuloId: string) {
  const [fila] = await comoPropietario<{ cantidad: string; valor: string }>(
    'select cantidad, valor from inventarios.saldos_de_articulos where articulo_id = $1',
    [articuloId],
  );
  return fila;
}

/** Compra y recibe `monto` quetzales de un artículo nuevo; devuelve el artículo y la entrada. */
export async function articuloRecibido(h: EscenarioDeHechosDeInventarios, lineaId: string, monto: string) {
  const articuloId = await crearArticulo(h.propietario, h.e.referencias);
  const renglon = renglonDeRecepcion(h.e, lineaId, { cantidad: '10', monto, articuloId });
  const respuesta = await recibir(h.e, [renglon], { fecha: HOY });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return { articuloId, entradaId: respuesta.cuerpo.documentos[0].renglones[0].movimientoId as string };
}

export const pedirReparto = (
  h: EscenarioDeHechosDeInventarios,
  lineaId: string | null,
  datos: { monto: string; entradas: string[] },
) =>
  h.propietario.post(RUTA_COSTOS_ADICIONALES, {
    ...{ fecha: HOY, lineaId, soporte: lineaId ? null : 'DUCA 1', monto: datos.monto, base: 'valor' },
    entradas: datos.entradas.map((movimientoDeEntradaId) => ({ movimientoDeEntradaId })),
  });

export async function repartir(
  h: EscenarioDeHechosDeInventarios,
  lineaId: string,
  datos: Parameters<typeof pedirReparto>[2],
) {
  const respuesta = await pedirReparto(h, lineaId, datos);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string };
}
