/** Los pasos de las pruebas de la causa del descarte (INV-5d): descartar, devolver y medir las cuentas en el mayor. */
import { expect } from 'vitest';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EscenarioDeHechosDeInventarios } from './escenario-de-hechos-de-inventarios.js';
import { lineaDeInventario, registrarDocumento, RUTA_POR_RECIBIR } from './escenario-de-recepciones.js';

export const CUENTAS_DE_LA_CAUSA = ['puente', 'apertura', 'gasto', 'ingresos'] as const;

/** Lo que cambiaron el puente, la transitoria, el gasto y otros ingresos (en centavos, deudor positivo). */
export const cambioDe = (h: EscenarioDeHechosDeInventarios, trabajo: () => Promise<unknown>) =>
  h.cambios([...CUENTAS_DE_LA_CAUSA], trabajo);

export async function descartar(h: EscenarioDeHechosDeInventarios, lineaId: string, causa?: string) {
  const cuerpo = { motivo: 'Prueba', ...(causa && { causa }) };
  const respuesta = await h.propietario.post(`${RUTA_POR_RECIBIR}/${lineaId}/descartar`, cuerpo);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as { causa: string | null; avisos: string[] };
}

export async function devolver(h: EscenarioDeHechosDeInventarios, lineaId: string) {
  const respuesta = await h.propietario.post(`${RUTA_POR_RECIBIR}/${lineaId}/devolver`, {});
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo as { avisos: string[] };
}

/**
 * Una línea como la deja el registro con Inventarios apagado: marcada, pero con su costo en el gasto y no en el puente.
 */
export async function registradaSinInventarios(
  h: EscenarioDeHechosDeInventarios,
  cambios: Record<string, unknown> = {},
) {
  const lineas = [lineaDeInventario(h.e, '1120.00', { esInventario: false })];
  const documento = await registrarDocumento(h.e, { lineas, ...cambios });
  await comoPropietario('update libro_de_compras.lineas_de_documento set es_inventario = true where id = $1', [
    documento.lineaIds[0],
  ]);
  return { documentoId: documento.documentoId, lineaId: documento.lineaIds[0]! };
}

/** El hecho del último cambio de marca de la línea. */
export async function hechoDeLaMarca(lineaId: string) {
  const [fila] = await comoPropietario<{ estado: string; error_detalle: string | null }>(
    `select h.estado, h.error_detalle from contabilidad.hechos h
       join core.registro_de_eventos e on e.id = h.evento_id
      where h.nombre = 'libro-de-compras.marca_de_inventario_cambiada' and e.datos->>'lineaId' = $1
      order by e.numero desc limit 1`,
    [lineaId],
  );
  return fila;
}
