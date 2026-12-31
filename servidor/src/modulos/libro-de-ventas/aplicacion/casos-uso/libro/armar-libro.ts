import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { notaDelLibro } from '../../../dominio/libro/factura-de-otro-mes.js';
import { libroDelPeriodo } from '../../../dominio/libro/libro-del-periodo.js';
import { tipoDeLibroDe, TITULO_DEL_LIBRO } from '../../../dominio/libro/tipo-de-libro.js';
import type { RegimenDeIva } from '../../../dominio/regimen-de-la-empresa.js';
import type { HistorialFiscalParaVentas } from '../../puertos/puertos-de-documentos.js';
import type { ConsultasDelLibro, IdentidadDeLaEmpresa, LibroArmado } from '../../puertos/puertos-del-libro.js';

export interface DependenciasParaArmarElLibro {
  consultas: ConsultasDelLibro;
  identidad: IdentidadDeLaEmpresa;
  historial: HistorialFiscalParaVentas;
}

/** `AAAA-MM` o `AAAA-MM-DD` → el primer día del mes del libro. */
export const periodoDelLibro = (periodo: string): string => `${periodo.slice(0, 7)}-01`;

/**
 * El régimen con que se registraron los documentos del mes (se copia a cada uno); sin documentos, el que rige en el
 * período según el historial fiscal; sin historial, el general.
 */
async function regimenDelLibro(
  dependencias: DependenciasParaArmarElLibro,
  operador: Operador,
  primerDia: string,
): Promise<RegimenDeIva> {
  const vigente = await dependencias.historial.regimenEn(operador.empresaId, primerDia, false);
  return vigente?.regimenIva ?? 'general';
}

/**
 * Arma el libro del período dentro de la unidad de trabajo en curso: el tipo de columnas y el título salen del régimen
 * de IVA de los documentos del mes (§3.4).
 */
export async function armarLibro(
  dependencias: DependenciasParaArmarElLibro,
  operador: Operador,
  primerDia: string,
): Promise<LibroArmado> {
  const documentos = await dependencias.consultas.documentosDelPeriodo(primerDia);
  const regimenIva = documentos[0]?.regimenIvaDeLaEmpresa ?? (await regimenDelLibro(dependencias, operador, primerDia));
  const deOtroMes = await dependencias.consultas.facturasDeOtroMes(primerDia);
  return {
    deOtroMes: deOtroMes.map((factura) => notaDelLibro(factura, primerDia)),
    libro: libroDelPeriodo(documentos, tipoDeLibroDe(regimenIva)),
    periodo: primerDia,
    regimenIva,
    titulo: TITULO_DEL_LIBRO[regimenIva],
    empresa: await dependencias.identidad.datos(operador),
  };
}
