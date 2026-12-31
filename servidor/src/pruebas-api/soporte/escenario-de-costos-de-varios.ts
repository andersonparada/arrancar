/** Lo que cambia el costo de un lote de varios productos después de anotado, y lo que se revisa. */
import { expect } from 'vitest';
import { salida } from './escenario-de-kardex.js';
import { FECHA, ORDENES } from './escenario-de-lotes.js';
import { costosDe, type Despiece } from './escenario-de-lotes-de-varios.js';
import { comprar, type EscenarioDeProduccion } from './escenario-de-produccion.js';

export const COSTOS = '/api/produccion/costos';

/** Una compra con fecha anterior al lote: mueve el promedio y con él lo que costó la materia prima. */
export const comprarAtrasado = (e: EscenarioDeProduccion, articuloId: string, datos: [string, string]) =>
  comprar(e, { articuloId, cantidad: datos[0], costoTotal: datos[1] });

export async function ponerAlDia(e: EscenarioDeProduccion) {
  const respuesta = await e.cuenta.propietario.post(`${COSTOS}/poner-al-dia`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as { actualizaciones: number; lotesPendientes: number };
}

export const actualizacionesDe = async (e: EscenarioDeProduccion, ordenId: string) => {
  const { actualizaciones } = (await e.cuenta.propietario.get(COSTOS)).cuerpo;
  return (actualizaciones as { id: string; ordenId: string; monto: string; estado: string }[]).filter(
    (una) => una.ordenId === ordenId,
  );
};

export const deshacer = (e: EscenarioDeProduccion, id: string) =>
  e.cuenta.propietario.post(`${COSTOS}/actualizaciones/${id}/deshacer`, { motivo: 'Prueba' });

export const ficha = async (e: EscenarioDeProduccion, ordenId: string) =>
  (await e.cuenta.propietario.get(`${ORDENES}/${ordenId}`)).cuerpo;

export const costosActuales = async (e: EscenarioDeProduccion, d: Despiece, ordenId: string) =>
  costosDe(d, await ficha(e, ordenId));

export const vender = (e: EscenarioDeProduccion, articuloId: string, cantidad: string) =>
  salida(e.cuenta.propietario, e, { bodegaId: e.bodegaId, fecha: FECHA, renglones: [{ articuloId, cantidad }] });
