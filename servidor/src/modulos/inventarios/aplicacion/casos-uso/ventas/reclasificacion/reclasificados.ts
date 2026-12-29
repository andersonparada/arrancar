import type { DocumentoDeReemplazo } from '../../../../../core/contratos/inventarios-ordenes.contratos.js';
import { CLASES_QUE_RECLASIFICAN } from '../../../../dominio/documento.js';
import { SalidaYaReclasificada } from '../../../../dominio/errores-de-reclasificacion.js';
import type { DocumentoGuardado } from '../../../puertos/repositorio-de-documentos.js';
import { causaDelArticulo } from './ajuste-por-venta-anulada.js';
import type { DatosDeReclasificacion, DependenciasDeReclasificacion } from './dependencias.js';

export function comoDocumentoDeReemplazo(
  origenId: string,
  documento: DocumentoGuardado,
  ajuste: { id: string; numero: number } | null,
): DocumentoDeReemplazo {
  return {
    origenId,
    documentoId: documento.id,
    clase: documento.clase as DocumentoDeReemplazo['clase'],
    numero: documento.numero,
    ajusteId: ajuste?.id ?? null,
    numeroDeAjuste: ajuste?.numero ?? null,
  };
}

/** El documento vigente que ya reemplazó la salida de un origen, si lo hay. */
async function vigenteDe({ documentos }: DependenciasDeReclasificacion, modulo: string, documentoId: string) {
  for (const clase of CLASES_QUE_RECLASIFICAN) {
    const documento = await documentos.buscarPorOrigen({ clase, modulo, documentoId });
    if (documento) return documento;
  }
  return null;
}

/** Repetir la orden responde lo mismo; pedir otra cosa sobre un origen ya reclasificado se rechaza. */
export async function yaReclasificado(
  dependencias: DependenciasDeReclasificacion,
  { modulo, hecho }: DatosDeReclasificacion,
  origenId: string,
): Promise<{ documento: DocumentoDeReemplazo; requiereFactura: boolean } | null> {
  const documento = await vigenteDe(dependencias, modulo, origenId);
  if (!documento) return null;
  const ajuste = documento.ajusteId ? await dependencias.ajustes.buscar(documento.ajusteId) : null;
  const igual = ajuste
    ? hecho.tipo === 'merma' &&
      ajuste.lineas.every((linea) => linea.causa === causaDelArticulo(hecho, linea.articuloId))
    : hecho.tipo === 'salida_especial' && documento.causa === hecho.causa;
  if (!igual) throw new SalidaYaReclasificada();
  return {
    documento: comoDocumentoDeReemplazo(origenId, documento, ajuste),
    requiereFactura: documento.requiereFactura,
  };
}
