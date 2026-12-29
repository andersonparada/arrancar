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
  if (respaldo.recibos.length > 0) {
    const cuales = respaldo.recibos.map(({ etiqueta }) => etiqueta).join(', ');
    throw new DocumentoConFacturaDeRecibo(
      `Esta factura respalda ${respaldo.recibos.length > 1 ? 'los recibos' : 'el recibo'} ${cuales}: no se elimina, anúlela.`,
    );
  }
  if (respaldo.tuvoFacturas)
    throw new DocumentoConFacturaDeRecibo('A este recibo se le anotó una factura: no se elimina, anúlelo.');
}

/**
 * Al anular la factura de sus recibos, el costo vuelve a como estaba: Inventarios anula sus rebajas, las líneas de cada
 * recibo recuperan su costo y los recibos quedan libres para otra factura. La partida de la factura la revierte
 * Contabilidad con `documento_anulado`.
 */
export async function quitarElRespaldo(
  { respaldos, vecinosDelRespaldo }: DependenciasDelRespaldo,
  operador: Operador,
  { guardado, motivo }: { guardado: DocumentoGuardado; motivo: string },
): Promise<void> {
  const { recibos } = guardado.respaldo;
  if (recibos.length === 0) return;
  const facturaId = guardado.documento.id;
  const rebajadas: string[] = [];
  for (const recibo of recibos) {
    const lineas = await respaldos.lineas(recibo.id);
    rebajadas.push(...lineas.filter((linea) => linea.costoRebajadoCentavos > 0).map(({ lineaId }) => lineaId));
  }
  if (rebajadas.length > 0) {
    await vecinosDelRespaldo.deshacerRebajas(operador, { facturaId, motivo, lineaIds: rebajadas });
    await respaldos.fijarRebajas(rebajadas.map((lineaId) => ({ lineaId, montoCentavos: 0 })));
  }
  await respaldos.liberar(facturaId);
}
