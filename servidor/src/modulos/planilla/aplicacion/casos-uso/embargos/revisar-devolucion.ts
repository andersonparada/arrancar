import { createHash } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  AutorizacionDesactualizada,
  ResolucionNoPermiteDevolver,
} from '../../../dominio/embargos/errores-de-embargo.js';
import { superadaParaDevolver } from '../../../dominio/embargos/resolucion.js';
import { DatosCambiadosAlAutorizar } from '../../../dominio/embargos/errores-de-liberacion.js';
import type { AutorizacionDeEmbargo } from '../../puertos/puertos-de-embargos.js';
import type { DependenciasDeEmbargos } from './dependencias-de-embargos.js';
import { exigirQueSigaDeMas, loDeMasDe } from './medir-lo-de-mas.js';
import type { Revision } from './revisar-liberacion.js';
import { lineaDeMasDto } from './ver-lo-retenido-de-mas.js';

/** Lo que ve quien va a autorizar una devolución de lo retenido de más, con el resumen que devuelve al hacerlo. */
export interface DevolucionRevisada {
  lineas: ReturnType<typeof lineaDeMasDto>[];
  huellaDeLoRevisado: string;
}

export async function devolucionRevisada(
  dependencias: DependenciasDeEmbargos,
  operador: Operador,
  { id, descuentoId, causa, monto, documentoDeRespaldo, resolucionId }: AutorizacionDeEmbargo,
): Promise<DevolucionRevisada> {
  const medido = await loDeMasDe(dependencias, operador, { descuentoId, autorizacionId: id });
  const pedidas = new Set((await dependencias.devoluciones.lineasDe(id)).map(({ lineaDeReciboId }) => lineaDeReciboId));
  const lineas = medido.lineas.filter(({ lineaId }) => pedidas.has(lineaId)).map(lineaDeMasDto);
  const vistos = [causa, monto, documentoDeRespaldo, resolucionId, lineas];
  return { lineas, huellaDeLoRevisado: createHash('sha256').update(JSON.stringify(vistos)).digest('hex') };
}

/** Una resolución posterior a la que se citó puede haber llegado mientras la solicitud esperaba. */
async function exigirQueNoEsteSuperada(
  { resoluciones }: DependenciasDeEmbargos,
  { tipo, descuentoId, resolucionId }: AutorizacionDeEmbargo,
): Promise<void> {
  if (tipo !== 'devolver') return;
  const todas = await resoluciones.deLaOrden(descuentoId);
  if (superadaParaDevolver(todas, { resolucionId: resolucionId!, descuentoId })) {
    throw ResolucionNoPermiteDevolver.porOtraPosterior();
  }
}

/**
 * Al autorizar una devolución se mide otra vez: lo que se pide sigue pudiéndose devolver y es lo que se vio.
 * @throws DatosCambiadosAlAutorizar, ResolucionNoPermiteDevolver o AutorizacionDesactualizada.
 */
export async function revisarDevolucion(
  dependencias: DependenciasDeEmbargos,
  operador: Operador,
  { autorizacion, huella }: Revision,
): Promise<void> {
  const { tipo, estado, id, monto } = autorizacion;
  if (estado !== 'solicitada' || (tipo !== 'devolver' && tipo !== 'devolver_de_mas')) return;
  await exigirQueNoEsteSuperada(dependencias, autorizacion);
  if (tipo === 'devolver_de_mas') {
    const { huellaDeLoRevisado } = await devolucionRevisada(dependencias, operador, autorizacion);
    if (huella !== huellaDeLoRevisado) throw new DatosCambiadosAlAutorizar();
    await exigirQueSigaDeMas(dependencias, operador, autorizacion);
  }
  if (aCentavos(monto ?? '0') > (await dependencias.devoluciones.devolvibleDe(id))) {
    throw new AutorizacionDesactualizada();
  }
}
