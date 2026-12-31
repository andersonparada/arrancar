import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aDiezmilesimas, deDiezmilesimas } from '../../../dominio/cantidades.js';
import { OrdenInvalida } from '../../../dominio/errores.js';
import { cobra } from '../../../dominio/liga-con-factura.js';
import { entraABodega } from '../../../dominio/recepcion.js';
import type { SolicitudDeLigaDeFactura } from '../../dto/factura.dto.js';
import type { DocumentoDeCompra, EntradaDeRecibo } from '../../puertos/facturas.js';
import type { DependenciasDeFacturas } from './dependencias.js';
import type { ParteArmada } from './preparar-liga.js';

const OTRA_MONEDA =
  'Lo que entró a bodega sin factura se estimó en quetzales: la entrada queda por facturar, porque la factura es en otra moneda.';

export interface PorLigarABodega {
  documento: DocumentoDeCompra;
  solicitud: SolicitudDeLigaDeFactura;
  partes: readonly ParteArmada[];
  verCostos: boolean;
}

/** Cada línea de la factura que cobra algo que entró a bodega, con las entradas de sus recibos. */
function lineasParaLaBodega(partes: readonly ParteArmada[], entradas: readonly EntradaDeRecibo[]) {
  const porLinea = new Map<string, ParteArmada[]>();
  for (const parte of partes) {
    const id = parte.fila.lineaDeDocumentoId;
    porLinea.set(id, [...(porLinea.get(id) ?? []), parte]);
  }
  return [...porLinea].flatMap(([lineaId, deLaLinea]) => {
    const conEntrada = deLaLinea.filter((p) => entradas.some((e) => e.lineaDeOrdenId === p.linea.id));
    if (conEntrada.length === 0) return [];
    const unidadId = conEntrada[0]!.linea.unidadId;
    if (conEntrada.some((p) => p.linea.unidadId !== unidadId))
      throw new OrdenInvalida('Ligue por separado lo que se pidió en unidades distintas.');
    const cantidad = conEntrada.reduce((suma, p) => suma + aDiezmilesimas(p.fila.cantidad), 0n);
    const movimientos = entradas.filter((e) => conEntrada.some((p) => p.linea.id === e.lineaDeOrdenId));
    return [
      {
        lineaId,
        unidadId,
        cantidadFacturada: deDiezmilesimas(cantidad),
        entradas: movimientos.map(({ movimientoId }) => ({ movimientoId, cantidad: null })),
      },
    ];
  });
}

/**
 * «Una sola acción»: si lo facturado ya entró a bodega con un recibo, se liga también su entrada. Una factura que llega
 * antes que la mercadería no tiene todavía qué ligar allá.
 * @returns La liga de Inventarios (nula si no hubo qué), las líneas del Libro que cubre y los avisos.
 */
export async function ligarConLaBodega(
  dependencias: DependenciasDeFacturas,
  operador: Operador,
  { documento, solicitud, partes, verCostos }: PorLigarABodega,
): Promise<{ ligaId: string | null; lineas: Set<string>; avisos: string[] }> {
  const nada = { ligaId: null, lineas: new Set<string>(), avisos: [] };
  if (!cobra(documento.tipo) || documento.tipo === 'nota_de_debito') return nada;
  const deBodega = partes.filter((p) => entraABodega(p.linea));
  const entradas = await dependencias.facturas.entradasDeRecibos(deBodega.map((p) => p.linea.id));
  if (entradas.length === 0) return nada;
  if (documento.moneda !== 'GTQ') return { ...nada, avisos: [OTRA_MONEDA] };
  const lineas = lineasParaLaBodega(deBodega, entradas);
  const hecha = await dependencias.bodegaDeFacturas.ligar(operador, {
    ...{ documentoDeCompraId: documento.id, lineas, verCostos },
    claveDeIdempotencia: solicitud.claveDeIdempotencia,
    motivoDeLaDiferencia: solicitud.motivoDeLaDiferencia,
  });
  return { ...hecha, lineas: new Set(lineas.map((l) => l.lineaId)) };
}
