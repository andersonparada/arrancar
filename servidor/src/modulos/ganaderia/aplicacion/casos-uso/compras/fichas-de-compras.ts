import { numeroConAnio } from '../../../../core/compartido/dominio/numero-con-anio.js';
import { DocumentoDeCompraAnulado, LineaDelLibroYaLigada } from '../../../dominio/errores-de-salidas.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FichaDeCompraDto, LineaDelLibroSolicitada } from '../../dto/compra.dto.js';
import { sinPreciosDeCompra } from '../../dto/precios.js';
import type { DependenciasDeCompras } from './dependencias-de-compras.js';

/** La ficha de una compra: sus datos, sus animales, sus líneas del libro y sus documentos de respaldo. */
export async function fichaDeCompra(
  { consultas, documentos }: Pick<DependenciasDeCompras, 'consultas' | 'documentos'>,
  compraId: string,
): Promise<FichaDeCompraDto> {
  const ficha = await consultas.ficha(compraId);
  return { ...ficha, documentos: await documentos.delDueno({ tipo: 'compra', id: compraId }) };
}

/** La ficha para devolverla a quien la pidió: sin los precios si no tiene `ganaderia.compras.ver` (§11.1). */
export async function fichaDeCompraParaElOperador(
  dependencias: Pick<DependenciasDeCompras, 'consultas' | 'documentos' | 'permisos'>,
  operador: Operador,
  compraId: string,
): Promise<FichaDeCompraDto> {
  const ficha = await fichaDeCompra(dependencias, compraId);
  return (await dependencias.permisos.tiene(operador, 'ganaderia.compras.ver')) ? ficha : sinPreciosDeCompra(ficha);
}

/**
 * Liga líneas del Libro de compras a la compra: cada una debe existir en el libro de la empresa y no alimentar otra
 * compra (una línea del libro alimenta una sola; una compra puede tener la del ganado y la del flete).
 * @throws RecursoNoEncontrado si alguna línea no existe en el libro.
 * @throws DocumentoDeCompraAnulado si alguna es de un documento anulado.
 * @throws LineaDelLibroYaLigada si alguna ya alimenta una compra.
 */
export async function ligarLineasDelLibro(
  { lineas }: Pick<DependenciasDeCompras, 'lineas'>,
  datos: { compraId: string; nuevas: LineaDelLibroSolicitada[] },
): Promise<void> {
  const { compraId, nuevas } = datos;
  if (nuevas.length === 0) return;
  if ((await lineas.cuantasExisten(nuevas)) !== new Set(nuevas.map((l) => l.lineaDeDocumentoId)).size)
    throw new RecursoNoEncontrado('Una de las líneas del libro de compras');
  if ((await lineas.cuantasDeDocumentosAnulados(nuevas)) > 0)
    throw new DocumentoDeCompraAnulado('Una de las líneas pertenece a un documento anulado del libro de compras.');
  if ((await lineas.yaLigadas(nuevas)).length > 0)
    throw new LineaDelLibroYaLigada('Una de las líneas del libro ya alimenta una compra de ganado.');
  await lineas.agregar(compraId, nuevas);
}

/** El mensaje cuando el documento del libro no se puede anular: el número solo se muestra si el operador ve la compra. */
export function mensajeDeCompraLigada(compra: { numero: number; anioDeNumero: number } | null): string {
  return compra
    ? `Anule primero la compra de ganado ${numeroConAnio(compra.numero, compra.anioDeNumero, '/')}.`
    : 'El documento está ligado a una compra de ganado de una finca que usted no tiene asignada.';
}
