import type { CatalogosParaDocumentos } from '../../puertos/puertos-de-documentos.js';

export interface TipoTomadoDelConcepto {
  tipo: 'bien' | 'servicio';
  aviso: string;
}

/** El Excel de la SAT no dice si es un bien o un servicio: se toma el del concepto elegido y se avisa. */
export async function tipoDelConcepto(
  catalogos: CatalogosParaDocumentos,
  conceptoId: string,
): Promise<TipoTomadoDelConcepto | null> {
  const [concepto] = await catalogos.conceptos([conceptoId]);
  if (!concepto) return null;
  const aviso = `La SAT no dice si es un bien o un servicio: se usó «${concepto.tipoPorOmision}», el de «${concepto.nombre}».`;
  return { tipo: concepto.tipoPorOmision, aviso };
}
