import { calcularLineasDeOrden } from '../../../dominio/calculo-de-lineas.js';
import type { LineaDeOrden } from '../../../dominio/linea-de-orden.js';
import type { DatosDeOrden, MontosDeOrden } from '../../../dominio/orden.js';
import type { DependenciasDeArmado } from './dependencias.js';
import { montosDeLaOrden } from './montos.js';
import { revisarReferencias, type Revision } from './revisar-referencias.js';

export interface OrdenArmada {
  datos: DatosDeOrden;
  lineas: LineaDeOrden[];
  montos: MontosDeOrden;
}

async function lineasCalculadas({ estimacion }: DependenciasDeArmado, { operador, solicitud }: Revision) {
  const { fecha, proveedorId, lineas } = solicitud;
  const combustibles = lineas.flatMap((linea) => (linea.combustible ? [linea.combustible] : []));
  const datos = await estimacion.consultar(operador, { fecha, proveedorId, combustibles });
  const fiscal = { ...datos, tasaDeIva: BigInt(datos.tasaDeIva) };
  return calcularLineasDeOrden(lineas, { fiscal, combustibles: datos.combustibles });
}

/** De lo que escribió el usuario a lo que se guarda: revisa las referencias y calcula líneas y totales. */
export async function armarOrden(dependencias: DependenciasDeArmado, revision: Revision): Promise<OrdenArmada> {
  await revisarReferencias(dependencias, revision);
  const lineas = await lineasCalculadas(dependencias, revision);
  const { lineas: _, ...datos } = revision.solicitud;
  const totalConIva = lineas.reduce((suma, linea) => suma + linea.total, 0);
  const montos = await montosDeLaOrden(dependencias, revision.operador, { moneda: datos.moneda, totalConIva });
  return { datos, lineas, montos };
}
