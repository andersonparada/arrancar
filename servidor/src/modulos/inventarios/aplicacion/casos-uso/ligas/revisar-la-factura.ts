import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  DocumentoQueNoSeLiga,
  FacturaDeUnRecibo,
  LineaQueNoSeLiga,
  ProveedorDistinto,
} from '../../../dominio/errores-de-ligas.js';
import type { LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import type { DocumentoPorLigar } from '../../puertos/ligas-por-facturar.js';
import type { DocumentoGuardado } from '../../puertos/repositorio-de-documentos.js';

const SIN_DEUDA_PROPIA = ['nota_de_credito', 'nota_de_debito'];

/**
 * Solo se liga a un documento vigente, en quetzales, que crea deuda; nunca a la factura de un recibo.
 * @throws RecursoNoEncontrado, FacturaDeUnRecibo, DocumentoQueNoSeLiga.
 */
export function exigirLigable(documento: DocumentoPorLigar | null): DocumentoPorLigar {
  if (!documento) throw new RecursoNoEncontrado('El documento');
  if (documento.reciboQueRespalda) throw new FacturaDeUnRecibo();
  if (!documento.vigente) throw new DocumentoQueNoSeLiga('El documento está anulado en el libro.');
  if (SIN_DEUDA_PROPIA.includes(documento.tipo))
    throw new DocumentoQueNoSeLiga('Solo se liga a una factura, un recibo o una factura especial.');
  if (documento.moneda !== 'GTQ')
    throw new DocumentoQueNoSeLiga('Lo que llegó sin factura se estimó en quetzales: no se liga a otra moneda.');
  return documento;
}

/**
 * La línea es del documento, de inventario y su costo está en el puente. Se revisa con el candado ya tomado: ahí se ve
 * si mientras tanto anularon la factura.
 * @throws LineaQueNoSeLiga, DocumentoQueNoSeLiga.
 */
export function exigirLineaLigable(linea: LineaDeCompra | undefined, documentoId: string): LineaDeCompra {
  if (!linea || linea.documentoId !== documentoId) throw new RecursoNoEncontrado('La línea');
  if (!linea.documentoVigente) throw new DocumentoQueNoSeLiga('El documento está anulado en el libro.');
  if (linea.descartada) throw new LineaQueNoSeLiga('La línea se descartó en «Por recibir».');
  if (!linea.esInventario || linea.enPuente === false)
    throw new LineaQueNoSeLiga('Marque la línea como inventario en el Libro de compras antes de ligarla.');
  return linea;
}

/** @throws ProveedorDistinto si alguna entrada es de otro proveedor. */
export function exigirMismoProveedor(factura: DocumentoPorLigar, entradas: Iterable<DocumentoGuardado>): void {
  for (const entrada of entradas) if (entrada.proveedorId !== factura.proveedorId) throw new ProveedorDistinto();
}
