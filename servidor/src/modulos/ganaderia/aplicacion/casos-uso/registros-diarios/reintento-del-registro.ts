import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { MovimientoDeLote } from '../../../dominio/movimiento-de-lote.js';
import type { RegistroDiario } from '../../../dominio/registro-diario.js';
import type { SolicitudDeRegistroDiario } from '../../dto/registro-diario.dto.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import type { DependenciasDeRegistrosDiarios } from './dependencias-de-registros-diarios.js';
import { muertesDeLaCaptura } from './muertes-de-la-captura.js';

interface Captura {
  loteId: string;
  solicitud: SolicitudDeRegistroDiario;
}

/** Si el libro dice las mismas muertes y descartes, y de la categoría que se dice (sin decirla, la puso el servidor). */
function lasMismasMuertes(filas: readonly MovimientoDeLote[], solicitud: SolicitudDeRegistroDiario): boolean {
  const { muertes, descartes } = muertesDeLaCaptura(filas);
  const { categoria } = solicitud;
  const deEsaCategoria = categoria === null || filas.every((fila) => fila.instantanea().categoria === categoria);
  return muertes === solicitud.muertes && descartes === solicitud.descartes && deEsaCategoria;
}

/** Un reintento de una corrección encuentra ya anulado el que corrigió; si no, la clave era de otra captura. */
async function quedaSinAnular(registros: DependenciasDeRegistrosDiarios['registros'], corrigeA: string | null) {
  return corrigeA !== null && (await registros.buscar(corrigeA))?.instantanea().estado !== 'anulado';
}

/**
 * La captura ya guardada con esa clave (la señal se cortó y la pantalla la reintenta), o nada si la clave es nueva. Se
 * compara todo antes de anotar nada: huevos, alimento, observaciones, muertes, descartes, su categoría si se dijo y quién.
 * @throws ClaveDeCapturaReutilizada si la clave guardó otra cosa, la usó otra persona o está solo en el libro.
 */
export async function reintentoDelRegistro(
  { registros, movimientos }: DependenciasDeRegistrosDiarios,
  operador: Operador,
  { loteId, solicitud }: Captura,
): Promise<RegistroDiario | null> {
  const previo = await registros.porClave(solicitud.claveDeCaptura);
  const enElLibro = (await movimientos.porClave(solicitud.claveDeCaptura)).map((m) => m.movimiento);
  if (!previo) {
    if (enElLibro.length) throw new ClaveDeCapturaReutilizada();
    return null;
  }
  const igual =
    previo.registradoPor === operador.usuarioId &&
    previo.registro.coincideCon({ ...solicitud, loteId }) &&
    lasMismasMuertes(enElLibro, solicitud);
  if (!igual || (await quedaSinAnular(registros, solicitud.corrigeA))) throw new ClaveDeCapturaReutilizada();
  return previo.registro;
}
