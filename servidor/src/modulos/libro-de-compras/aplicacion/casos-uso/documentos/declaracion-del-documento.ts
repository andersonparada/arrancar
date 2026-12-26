import { DocumentoYaDeclarado } from '../../errores-de-periodos.js';
import type { DeclaracionCitada } from '../../../dominio/periodos/avisos-de-periodos.js';
import type { DocumentoGuardado } from '../../puertos/puertos-de-baja-de-documentos.js';
import type { ControlDePeriodos } from '../../puertos/puertos-de-periodos.js';

/**
 * La declaración en la que iba el documento, o `null`. Es un hecho del documento y no del estado del mes: reabrirlo no
 * la borra. Lo que está fuera del libro nunca fue en una declaración.
 */
export function declaracionDe(
  control: ControlDePeriodos,
  { documento, creadoEn }: DocumentoGuardado,
): Promise<DeclaracionCitada | null> {
  if (!documento.muestraEnReportesSat) return Promise.resolve(null);
  return control.declaradoDesde(documento.periodo, creadoEn);
}

/**
 * Eliminar borra la prueba de lo declarado: con crédito fiscal solo se puede anular.
 *
 * @throws DocumentoYaDeclarado si el documento iba en una declaración.
 */
export async function exigirSinDeclaracion(
  control: ControlDePeriodos,
  guardado: DocumentoGuardado,
  { empresaConCreditoFiscal }: { empresaConCreditoFiscal: boolean },
): Promise<void> {
  if (!empresaConCreditoFiscal) return;
  if (await declaracionDe(control, guardado)) throw new DocumentoYaDeclarado(guardado.documento.periodo);
}
