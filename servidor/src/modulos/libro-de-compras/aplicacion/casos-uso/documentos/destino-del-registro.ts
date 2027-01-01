import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DestinoNoDisponible } from '../../../dominio/errores-de-documento.js';
import type { SolicitudDeDocumento } from '../../dto/solicitud-de-documento.js';
import type { DestinosDeDocumentos } from '../../puertos/puertos-de-documentos.js';

/** La nota sigue al destino de su factura (basta con que la pueda atender); lo demás exige un destino ofrecido. */
async function estaDisponible(
  destinos: DestinosDeDocumentos,
  operador: Operador,
  { destino, documentoAfectadoId }: SolicitudDeDocumento,
): Promise<boolean> {
  if (destino === null) return false;
  if (documentoAfectadoId !== null && (await destinos.atiende(operador, destino))) return true;
  return (await destinos.activos(operador)).includes(destino);
}

/**
 * Registrar exige el destino disponible; la vista previa sin destino no dice nada y con uno no disponible solo avisa.
 * @throws DestinoNoDisponible si se exige y no lo está (o no se eligió).
 */
export async function revisarDestino(
  destinos: DestinosDeDocumentos,
  operador: Operador,
  { solicitud, exigir }: { solicitud: SolicitudDeDocumento; exigir: boolean },
): Promise<string[]> {
  const { destino } = solicitud;
  if (destino === null && !exigir) return [];
  if (await estaDisponible(destinos, operador, solicitud)) return [];
  if (exigir || destino === null) throw new DestinoNoDisponible(destino ?? 'sin elegir');
  return [new DestinoNoDisponible(destino).message];
}
