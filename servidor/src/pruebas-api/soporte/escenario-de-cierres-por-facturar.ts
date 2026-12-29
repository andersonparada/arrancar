/**
 * Lo que comparten las pruebas de «Me llegó» con un mes cerrado (ME-LLEGO, B3): la historia en la que el reparto de una
 * liga descuenta una devolución de fecha posterior, y lo que ese mes debe conservar.
 */
import { HOY, primerDiaDelMes } from './escenario-de-documentos.js';
import { renglonesDeFoto } from './escenario-de-cierres.js';
import { kardexDe, salida } from './escenario-de-kardex.js';
import { bien, CON_IVA, cuerpoDeLiga, type EscenarioDeLigas } from './escenario-de-ligas.js';
import {
  anotar,
  cuerpoDeDevolucion,
  RUTA_DEVOLUCIONES_SIN_FACTURA,
  RUTA_POR_FACTURAR,
} from './escenario-de-por-facturar.js';
import type { EscenarioDeRecepciones } from './escenario-de-recepciones.js';

/** El mes que se cierra (el anterior al de hoy) y sus días. */
export const MES = primerDiaDelMes(-1);
export const dia = (n: number) => `${MES.slice(0, 8)}${String(n).padStart(2, '0')}`;

export const sacar = (
  l: EscenarioDeLigas,
  e: EscenarioDeRecepciones,
  datos: { articuloId: string; cantidad: string; fecha: string },
) =>
  salida(l.propietario, l.base, {
    bodegaId: e.bodegaId,
    fecha: datos.fecha,
    renglones: [{ articuloId: datos.articuloId, cantidad: datos.cantidad }],
  });

export const devolver = (
  l: EscenarioDeLigas,
  entradaId: string,
  datos: { movimientoId: string; cantidad: string; fecha: string },
) =>
  l.propietario.post(`${RUTA_POR_FACTURAR}/${entradaId}/devoluciones`, {
    ...cuerpoDeDevolucion(datos.movimientoId, datos.cantidad),
    fecha: datos.fecha,
  });

export const anularDevolucion = (l: EscenarioDeLigas, id: string) =>
  l.propietario.post(`${RUTA_DEVOLUCIONES_SIN_FACTURA}/${id}/anular`, { motivo: 'No se devolvió' });

/** El kardex del artículo hasta el último día del mes que se cierra. */
export async function kardexDelMes(l: EscenarioDeLigas, articuloId: string) {
  const { renglones } = await kardexDe(l.propietario, articuloId);
  return (renglones as { fecha: string }[]).filter((r) => r.fecha < primerDiaDelMes(0));
}

/** La foto del mes cerrado y el kardex a esa fecha, del artículo. */
export async function loCerrado(l: EscenarioDeLigas, articuloId: string) {
  const foto = (await renglonesDeFoto(l.propietario, MES)).filter((r) => r.articuloId === articuloId);
  return { foto, kardex: await kardexDelMes(l, articuloId) };
}

/** Liga una factura recibida el día 20 del mes: 35 unidades a Q250.00 de costo, contra Q280.00 estimados. */
export async function ligarEnElMes(l: EscenarioDeLigas, e: EscenarioDeRecepciones, movimientoId: string) {
  const fechas = { fechaEmision: dia(20), fechaRecepcion: dia(20) };
  const factura = await l.factura(e, ['9800.00'], { ...CON_IVA, ...fechas });
  const datos = { movimientoId, cantidad: '35', motivo: 'Precio' };
  return bien(l.ligar(cuerpoDeLiga(factura.documentoId, factura.lineaIds[0]!, datos)));
}

/** Llegan 40 el día 1, salen 30 el día 3, se anota hoy la devolución de 5 y se liga con fecha del día 20. */
export async function historiaDelHallazgo(l: EscenarioDeLigas) {
  const e = await l.proveedor('pequeno_contribuyente');
  const articuloId = await l.articulo();
  const entrada = await anotar(e, [{ articuloId, cantidad: '40', monto: '11200.00' }], { fecha: dia(1) });
  const movimientoId = entrada.porFacturar[0].movimientoId as string;
  await bien(sacar(l, e, { articuloId, cantidad: '30', fecha: dia(3) }));
  const devolucion = await bien(devolver(l, entrada.id, { movimientoId, cantidad: '5', fecha: HOY }));
  const liga = await ligarEnElMes(l, e, movimientoId);
  return { e, articuloId, entradaId: entrada.id as string, devolucionId: devolucion.id as string, liga };
}
