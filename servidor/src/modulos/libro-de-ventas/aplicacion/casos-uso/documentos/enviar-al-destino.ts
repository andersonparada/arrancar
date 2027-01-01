import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DocumentoDeVenta } from '../../../dominio/documento-de-venta.js';
import type { DestinosDeVenta, RepositorioDeDocumentosDeVenta } from '../../puertos/puertos-de-documentos.js';
import { paraElDestino } from './documento-para-otros-modulos.js';

/**
 * Si va a la cartera, se la manda en la misma transacción; sus avisos se suman a los del registro. Una nota de una
 * factura que fue a un módulo desactivado se registra igual y se queda sin enviar: la bandeja la ingresa al reactivar.
 */
export async function enviarAlDestino(
  { repositorio, destinos }: { repositorio: RepositorioDeDocumentosDeVenta; destinos: DestinosDeVenta },
  operador: Operador,
  datos: {
    documento: DocumentoDeVenta;
    tieneVentaDeActivo: boolean;
    destinosActivos: readonly string[];
    yaEnLaCartera?: boolean | undefined;
    sustituyeCargos?: string[] | undefined;
  },
): Promise<string[]> {
  const { documento, destinosActivos, yaEnLaCartera } = datos;
  if (!documento.destino || !destinosActivos.includes(documento.destino)) return [];
  // Su abono ya está: enviarla, ahora o al reactivar la cartera, rebajaría dos veces.
  if (yaEnLaCartera) {
    await repositorio.marcarProcesado(documento.id, true);
    return [];
  }
  return destinos.recibir(operador, documento.destino, paraElDestino(documento, datos));
}
