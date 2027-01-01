import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { OrdenInvalida, OrdenNoEditable } from '../../../dominio/errores.js';
import { cobra, exigirCantidadYReposicion, repartirLinea, signoDe } from '../../../dominio/liga-con-factura.js';
import type { ParteDeOrdenSolicitada } from '../../dto/factura.dto.js';
import type { LineaDeOrdenDto, OrdenDto } from '../../dto/orden.dto.js';
import type { DocumentoDeCompra, FilaDeLiga, LineaDeDocumento } from '../../puertos/facturas.js';
import { ordenLeida } from '../ordenes/dependencias.js';
import type { DependenciasDeFacturas } from './dependencias.js';

export interface ParteArmada {
  fila: FilaDeLiga;
  orden: OrdenDto;
  linea: LineaDeOrdenDto;
}

/** El documento, ya con el candado: vigente, de los que se ligan y que no sea la factura de un recibo. */
export function exigirLigable(documento: DocumentoDeCompra | null): DocumentoDeCompra {
  if (!documento) throw new RecursoNoEncontrado('El documento');
  if (!documento.vigente) throw new OrdenNoEditable('El documento está anulado en el libro.');
  if (documento.respaldaRecibos)
    throw new OrdenNoEditable('Es la factura de un recibo: ligue el recibo, no la factura.');
  if (!cobra(documento.tipo) && documento.tipo !== 'nota_de_credito')
    throw new OrdenNoEditable('Ese documento no se liga a una orden.');
  return documento;
}

function parejasUnicas(partes: readonly ParteDeOrdenSolicitada[]): void {
  if (partes.length === 0) throw new OrdenInvalida('Elija al menos una cosa de la factura.');
  const parejas = new Set(partes.map((p) => `${p.lineaDeDocumentoId}:${p.lineaDeOrdenId}`));
  if (parejas.size !== partes.length) throw new OrdenInvalida('No repita la misma cosa de la orden en una línea.');
}

function deLaOrden(ordenes: Map<string, OrdenDto>, documento: DocumentoDeCompra, parte: ParteDeOrdenSolicitada) {
  const orden = ordenes.get(parte.ordenId)!;
  if (orden.estado !== 'vigente' && orden.estado !== 'cerrada')
    throw new OrdenNoEditable('Solo se liga la factura de una orden enviada.');
  if (orden.proveedorId !== documento.proveedorId)
    throw new OrdenNoEditable('La factura y la orden deben ser del mismo proveedor.');
  const linea = orden.lineas.find((l) => l.id === parte.lineaDeOrdenId);
  if (!linea) throw new RecursoNoEncontrado('La línea de la orden');
  return { orden, linea };
}

/** Una nota corrige una factura: lo que toca ya debe estar ligado a ella. */
async function exigirFacturaLigada(
  { facturas }: DependenciasDeFacturas,
  documento: DocumentoDeCompra,
  partes: readonly ParteDeOrdenSolicitada[],
): Promise<void> {
  if (documento.tipo !== 'nota_de_credito' && documento.tipo !== 'nota_de_debito') return;
  const ligadas = documento.documentoAfectadoId
    ? await facturas.lineasDeLaFactura(documento.documentoAfectadoId)
    : new Set<string>();
  if (partes.some((parte) => !ligadas.has(parte.lineaDeOrdenId)))
    throw new OrdenNoEditable('Ligue primero la factura que corrige esta nota.');
}

async function ordenesDe(dependencias: DependenciasDeFacturas, partes: readonly ParteDeOrdenSolicitada[]) {
  const ordenes = new Map<string, OrdenDto>();
  for (const id of [...new Set(partes.map((p) => p.ordenId))].sort())
    ordenes.set(id, await ordenLeida(dependencias, id));
  return ordenes;
}

interface DeUnaLinea {
  documento: DocumentoDeCompra;
  linea: LineaDeDocumento;
  partes: ParteDeOrdenSolicitada[];
}

async function montosDe({ facturas }: DependenciasDeFacturas, { linea, partes }: DeUnaLinea) {
  const ligado = (await facturas.ligado([linea.lineaId])).get(linea.lineaId);
  return repartirLinea({ ...linea, ligado: ligado ?? { total: 0n, costo: 0n, totalEnMoneda: 0n } }, partes);
}

async function filasDeLaLinea(
  dependencias: DependenciasDeFacturas,
  ordenes: Map<string, OrdenDto>,
  pedido: DeUnaLinea & { ligaId: string },
): Promise<ParteArmada[]> {
  const { documento, linea: deFactura, partes, ligaId } = pedido;
  const montos = await montosDe(dependencias, pedido);
  return partes.map((parte, i) => {
    const { orden, linea } = deLaOrden(ordenes, documento, parte);
    const repone = exigirCantidadYReposicion(documento.tipo, parte);
    const fila: FilaDeLiga = {
      ...montos[i]!,
      ...{ ligaId, ordenId: orden.id, lineaDeOrdenId: linea.id, repone, cantidad: parte.cantidad },
      documentoDeCompraId: documento.id,
      lineaDeDocumentoId: deFactura.lineaId,
      signo: signoDe(documento.tipo),
      vigente: true,
      facturaDeEntradaId: null,
      ligasDeBodegaPosteriores: [],
    };
    return { fila, orden, linea };
  });
}

interface Preparacion {
  ligaId: string;
  documento: DocumentoDeCompra;
  partes: readonly ParteDeOrdenSolicitada[];
}

/**
 * Revisa cada parte contra la orden (que el usuario debe ver) y contra lo que queda libre de la línea del Libro, y
 * calcula sus montos.
 * @throws RecursoNoEncontrado, OrdenInvalida, OrdenNoEditable.
 */
export async function prepararLiga(
  dependencias: DependenciasDeFacturas,
  { ligaId, documento, partes }: Preparacion,
): Promise<ParteArmada[]> {
  parejasUnicas(partes);
  await exigirFacturaLigada(dependencias, documento, partes);
  const ordenes = await ordenesDe(dependencias, partes);
  const armadas: ParteArmada[] = [];
  for (const id of [...new Set(partes.map((p) => p.lineaDeDocumentoId))].sort()) {
    const linea = documento.lineas.find((l) => l.lineaId === id);
    if (!linea) throw new RecursoNoEncontrado('La línea de la factura');
    const deLaLinea = partes.filter((p) => p.lineaDeDocumentoId === id);
    armadas.push(...(await filasDeLaLinea(dependencias, ordenes, { ligaId, documento, linea, partes: deLaLinea })));
  }
  return armadas;
}
