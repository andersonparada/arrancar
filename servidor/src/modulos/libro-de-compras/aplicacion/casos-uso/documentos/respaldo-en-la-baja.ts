import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirAnulable } from '../../../dominio/baja-de-documento.js';
import { DocumentoConFacturaDeRecibo } from '../../../dominio/errores-de-respaldo.js';
import { hechosDe } from './dto-de-ficha.js';
import type { DocumentoGuardado } from '../../puertos/puertos-de-baja-de-documentos.js';
import type { RepositorioDeRespaldos, VecinosDelRespaldo } from '../../puertos/puertos-de-respaldo.js';

export interface DependenciasDelRespaldo {
  respaldos: RepositorioDeRespaldos;
  vecinosDelRespaldo: VecinosDelRespaldo;
}

/**
 * @throws DocumentoYaAnulado, DocumentoConNotasVigentes… según `exigirAnulable`.
 * @throws DocumentoConFacturaDeRecibo si es un recibo con factura vigente.
 */
export function exigirQueSePuedaAnular(guardado: DocumentoGuardado): void {
  exigirAnulable(hechosDe(guardado));
  const { respaldo } = guardado;
  if (!respaldo.factura) return;
  throw new DocumentoConFacturaDeRecibo(
    `El recibo tiene la factura ${respaldo.factura.etiqueta}. Anule primero esa factura.`,
  );
}

/** @throws DocumentoConFacturaDeRecibo si es la factura de un recibo o un recibo al que alguna vez se le anotó una. */
export function exigirSinRespaldoParaEliminar({ respaldo }: DocumentoGuardado): void {
  if (respaldo.recibo)
    throw new DocumentoConFacturaDeRecibo(
      `Esta factura respalda el recibo ${respaldo.recibo.etiqueta}: no se elimina, anúlela.`,
    );
  if (respaldo.tuvoFacturas)
    throw new DocumentoConFacturaDeRecibo('A este recibo se le anotó una factura: no se elimina, anúlelo.');
}

/**
 * Al anular la factura de un recibo, el costo vuelve a como estaba: Inventarios anula sus rebajas y las líneas del
 * recibo recuperan su costo. La partida de la factura la revierte Contabilidad con `documento_anulado`.
 */
export async function quitarElRespaldo(
  { respaldos, vecinosDelRespaldo }: DependenciasDelRespaldo,
  operador: Operador,
  { guardado, motivo }: { guardado: DocumentoGuardado; motivo: string },
): Promise<void> {
  const { recibo } = guardado.respaldo;
  if (!recibo) return;
  const rebajadas = (await respaldos.lineas(recibo.id)).filter((linea) => linea.costoRebajadoCentavos > 0);
  if (rebajadas.length === 0) return;
  const lineaIds = rebajadas.map(({ lineaId }) => lineaId);
  await vecinosDelRespaldo.deshacerRebajas(operador, { facturaId: guardado.documento.id, motivo, lineaIds });
  await respaldos.fijarRebajas(rebajadas.map(({ lineaId }) => ({ lineaId, montoCentavos: 0 })));
}
