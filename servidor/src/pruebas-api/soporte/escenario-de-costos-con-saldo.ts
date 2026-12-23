/**
 * Un escenario de la carga inicial con costos de verdad (CU-9d): compras asignadas, insumos aplicados desde una bodega y
 * cosechas. La empresa empieza el 01/07/2026, así que las compras de junio son anteriores a su inicio.
 */
import { expect } from 'vitest';
import { crearArticuloDe, crearReferencias } from '../cultivos.soporte.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';
import {
  armarEscenarioDeAsignaciones,
  cuerpoDeAsignacion,
  nuevoCicloDe,
  propietarioDe,
  registrarFactura,
  RUTA_DE_ASIGNACIONES,
  type EscenarioDeAsignaciones,
} from './escenario-de-asignaciones.js';
import { crearBodega, entrada } from './escenario-de-kardex.js';
import { fijarFechaDeInicio } from './escenario-de-saldos-de-activos.js';

export const INICIO_CON_COSTOS = '2026-07-01';
export const CORTE_CON_COSTOS = '2026-06-30';

export interface EscenarioDeCostos {
  e: EscenarioDeAsignaciones;
  bodegaId: string;
  insumoId: string;
  maizId: string;
}

export async function armarEscenarioDeCostos(entorno: EntornoApi, usuario: string): Promise<EscenarioDeCostos> {
  const e = await armarEscenarioDeAsignaciones(entorno, usuario, ['bancos', 'cuentas-por-pagar']);
  const propietario = propietarioDe(e);
  const inicio = await fijarFechaDeInicio(e.siembras.cuenta, INICIO_CON_COSTOS);
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const referencias = await crearReferencias(propietario);
  const bodegaId = await crearBodega(propietario);
  const { cuenta } = e.siembras;
  const insumoId = await crearArticuloDe(cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  const maizId = await crearArticuloDe(cuenta, referencias, {
    tipoDeInventario: 'producto_terminado',
    manejaLotes: true,
  });
  const productos = await propietario.put(`/api/cultivos/cultivos/${e.siembras.anualId}/productos`, {
    productos: [{ articuloId: maizId, papel: 'principal', cuentaEnProduccion: true }],
  });
  expect(productos.estado, JSON.stringify(productos.cuerpo)).toBe(200);
  return { e, bodegaId, insumoId, maizId };
}

/** Un ciclo de maíz nuevo, sin costo. */
export const cicloNuevo = (s: EscenarioDeCostos) => nuevoCicloDe(s.e);

/**
 * Aplica insumos por Q300.00: el cargo que no es saldo inicial. La entrada a la bodega es del mismo día: así las pruebas
 * de la fecha de inicio que no aplican insumos no tienen movimientos de inventario que la frenen antes que Cultivos.
 */
export async function aplicarInsumos(s: EscenarioDeCostos, cicloId: string, fecha = '2026-07-05') {
  const propietario = propietarioDe(s.e);
  await entrada(propietario, {
    ...{ bodegaId: s.bodegaId, fecha },
    renglones: [{ articuloId: s.insumoId, cantidad: '150', costoTotal: '300.00' }],
  });
  const creada = await propietario.post('/api/cultivos/aplicaciones', {
    ...{ cicloId, fecha, bodegaId: s.bodegaId, rubroId: s.e.rubroId },
    renglones: [{ articuloId: s.insumoId, cantidad: '150' }],
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

export async function cosechar(s: EscenarioDeCostos, cicloId: string, fecha = '2026-07-20') {
  const creada = await propietarioDe(s.e).post('/api/cultivos/cosechas', {
    ...{ cicloId, fecha, bodegaId: s.bodegaId },
    renglones: [{ articuloId: s.maizId, cantidad: '50', metodoDeMedicion: 'bascula' }],
  });
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

/** El ciclo al que va una compra; `null`, la bolsa común de la localidad del escenario; o la bolsa de otra localidad. */
export type DestinoDeCompra = string | null | { localidadId: string };

/** Una compra del día de inicio asignada a su destino; devuelve el id de la asignación. */
export async function asignarCompra(s: EscenarioDeCostos, destino: DestinoDeCompra, monto = '800') {
  const fecha = INICIO_CON_COSTOS;
  const { lineaId } = await registrarFactura(s.e, { fechaEmision: fecha, fechaRecepcion: fecha });
  const aDonde =
    typeof destino === 'string' ? { cicloId: destino } : (destino ?? { localidadId: s.e.siembras.localidadId });
  const cuerpo = cuerpoDeAsignacion(s.e, { origen: 'linea_de_compra', origenId: lineaId, monto, ...aDonde });
  const creada = await propietarioDe(s.e).post(RUTA_DE_ASIGNACIONES, cuerpo);
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  return creada.cuerpo.id as string;
}

/**
 * Una compra emitida el 20/06/2026 (antes del inicio) con su costo en la fecha de inicio. Hasta CU-5f la asignación
 * rechaza una compra anterior, así que se registra con la fecha de inicio y aquí se le pone la de emisión de antes.
 */
export async function asignarCompraAnterior(s: EscenarioDeCostos, destino: DestinoDeCompra, monto = '800') {
  const id = await asignarCompra(s, destino, monto);
  await comoPropietario(`update cultivos.asignaciones set fecha_del_origen = '2026-06-20' where id = $1`, [id]);
  return id;
}
