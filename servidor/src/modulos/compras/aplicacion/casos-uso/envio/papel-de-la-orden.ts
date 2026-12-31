import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PapelDeOrden } from '../../dto/papel.dto.js';
import { ordenSinPrecios } from '../../dto/sin-precios.js';
import type { ConsultasOrdenes } from '../../puertos/consultas-ordenes.js';
import type { DatosDelEnvio } from '../../puertos/envio.js';
import { ordenLeida } from '../ordenes/dependencias.js';

export interface DependenciasDelPapel {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasOrdenes;
  datos: DatosDelEnvio;
}

export interface PedidoDePapel {
  ordenId: string;
  vePrecios: boolean;
}

/** La orden como la puede ver quien la pide, con el nombre de la empresa. Va dentro de una unidad de trabajo. */
export async function papelDe(
  dependencias: DependenciasDelPapel,
  operador: Operador,
  { ordenId, vePrecios }: PedidoDePapel,
): Promise<PapelDeOrden> {
  const orden = await ordenLeida(dependencias, ordenId);
  const empresa = await dependencias.datos.empresa(operador);
  return { empresa, orden: vePrecios ? orden : ordenSinPrecios(orden) };
}
