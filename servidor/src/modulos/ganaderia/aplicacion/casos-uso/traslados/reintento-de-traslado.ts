import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { PropiedadesDeMovimiento } from '../../../dominio/movimiento-de-lote.js';
import type { Traslado } from '../../../dominio/traslado.js';
import type { SolicitudDeTraslado } from '../../dto/traslado.dto.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import type { DependenciasDeTraslados } from './dependencias-de-traslados.js';

/** Las filas guardadas son las de lo que se pide: las mismas cabezas, al mismo lote. */
function mismasCabezas(filas: PropiedadesDeMovimiento[], solicitud: SolicitudDeTraslado): boolean {
  const { loteId, loteDeDestinoId = loteId, lineas } = solicitud;
  const entradas = filas.filter((m) => m.tipo === 'traslado_entrada');
  if (entradas.some((m) => m.loteId !== loteDeDestinoId)) return false;
  if (!lineas) return true;
  return (
    entradas.length === lineas.length &&
    lineas.every((l) => entradas.some((m) => m.categoria === l.categoria && m.cabezas === l.cabezas))
  );
}

/** El traslado guardado es el que se pide: el mismo lote, día y finca de destino. */
function mismoTraslado(traslado: Traslado | null, solicitud: SolicitudDeTraslado): boolean {
  if (!traslado) return false;
  const { loteId, fecha, localidadDeDestinoId } = traslado.instantanea();
  return (
    loteId === solicitud.loteId && fecha === solicitud.fecha && localidadDeDestinoId === solicitud.localidadDeDestinoId
  );
}

/**
 * El traslado que ya guardó esa clave, cuando la señal se cortó y la pantalla lo repite.
 * @throws ClaveDeCapturaReutilizada si la clave guardó otra cosa o la usó otra persona.
 */
export async function trasladoYaRegistrado(
  { libro, repositorio }: DependenciasDeTraslados,
  operador: Operador,
  solicitud: SolicitudDeTraslado & { claveDeCaptura: string },
): Promise<string | null> {
  const previas = await libro.porClave(solicitud.claveDeCaptura);
  if (previas.length === 0) return null;
  const filas = previas.map((previa) => previa.movimiento.instantanea());
  const trasladoId = filas[0]!.trasladoId;
  const traslado = trasladoId === null ? null : await repositorio.buscar(Identificador.desde(trasladoId));
  const propio = previas.every((previa) => previa.registradoPor === operador.usuarioId);
  if (!propio || !mismoTraslado(traslado, solicitud) || !mismasCabezas(filas, solicitud))
    throw new ClaveDeCapturaReutilizada();
  return trasladoId;
}
