import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  isrMensualDelPeriodo,
  type DocumentoParaElIsr,
  type IsrMensualDelPeriodo,
} from '../../../dominio/isr-mensual/clasificacion-del-isr.js';
import type { HistorialFiscalParaVentas } from '../../puertos/puertos-de-documentos.js';
import type { LectorDeConfiguracionDeRetenciones } from '../../puertos/puertos-de-retenciones.js';
import type { ConsultasDelIsr } from '../../puertos/puertos-del-isr.js';

export interface DependenciasDelCalculoDelIsr {
  consultas: ConsultasDelIsr;
  historial: HistorialFiscalParaVentas;
  configuracion: LectorDeConfiguracionDeRetenciones;
}

export type IsrDelPeriodo = { aplica: false } | { aplica: true; resultado: IsrMensualDelPeriodo };

/** Los ids de los documentos y de las facturas que corrigen sus notas: ahí se busca la retención. */
const idsConRetencion = (documentos: DocumentoParaElIsr[]): string[] => [
  ...new Set(documentos.flatMap((d) => (d.afectada ? [d.id, d.afectada.id] : [d.id]))),
];

/**
 * El ISR mensual del opcional simplificado del mes: solo si el historial fiscal dice que la empresa está en ese régimen
 * ese mes. Corre dentro de la unidad de trabajo en curso. `periodo` es `AAAA-MM-01`.
 */
export async function isrDelPeriodo(
  dependencias: DependenciasDelCalculoDelIsr,
  operador: Operador,
  periodo: string,
): Promise<IsrDelPeriodo> {
  const regimen = await dependencias.historial.regimenEn(operador.empresaId, periodo, false);
  if (regimen?.regimenIsr !== 'opcional_simplificado') return { aplica: false };
  const documentos = await dependencias.consultas.documentosParaElIsr(periodo);
  const retenciones = await dependencias.consultas.retencionesDeIsr(idsConRetencion(documentos));
  const configuracion = await dependencias.configuracion.paraEmpresa(operador);
  return { aplica: true, resultado: isrMensualDelPeriodo({ documentos, retenciones, configuracion }) };
}
