import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { cobra, deCentavos } from '../../../dominio/liga-con-factura.js';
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

const NADA_EN_BODEGA =
  'En bodega no se ligó nada: ya no quedaba nada por facturar de lo recibido, o de esa línea de la factura. Revise «Por facturar» en Inventarios.';

export interface PorLigarABodega {
  documento: DocumentoDeCompra;
  solicitud: SolicitudDeLigaDeFactura;
  partes: readonly ParteArmada[];
  verCostos: boolean;
}

export interface LigadoEnBodega {
  /** La liga de Inventarios; nula si no hubo qué. */
  ligaId: string | null;
  /** Las partes que se mandaron a ligar allá. */
  partes: ReadonlySet<ParteArmada>;
  avisos: string[];
}

/** Cada parte que ya entró a bodega, con su cantidad, su costo y las entradas de los recibos de su línea de orden. */
function lineaParaLaBodega({ fila, linea }: ParteArmada, entradas: readonly EntradaDeRecibo[]) {
  return {
    lineaId: fila.lineaDeDocumentoId,
    unidadId: linea.unidadId,
    cantidadFacturada: fila.cantidad,
    costoDeLaParte: deCentavos(fila.costo),
    entradas: entradas
      .filter((e) => e.lineaDeOrdenId === linea.id)
      .map(({ movimientoId }) => ({ movimientoId, cantidad: null })),
  };
}

/**
 * «Una sola acción»: si lo facturado ya entró a bodega con un recibo, se liga también su entrada. Una factura que llega
 * antes que la mercadería no tiene todavía qué ligar allá.
 */
export async function ligarConLaBodega(
  dependencias: DependenciasDeFacturas,
  operador: Operador,
  { documento, solicitud, partes, verCostos }: PorLigarABodega,
): Promise<LigadoEnBodega> {
  const nada = { ligaId: null, partes: new Set<ParteArmada>(), avisos: [] };
  if (!cobra(documento.tipo) || documento.tipo === 'nota_de_debito') return nada;
  const deBodega = partes.filter((p) => entraABodega(p.linea));
  const entradas = await dependencias.facturas.entradasDeRecibos(deBodega.map((p) => p.linea.id));
  const conEntrada = deBodega.filter((p) => entradas.some((e) => e.lineaDeOrdenId === p.linea.id));
  if (conEntrada.length === 0) return nada;
  if (documento.moneda !== 'GTQ') return { ...nada, avisos: [OTRA_MONEDA] };
  const hecha = await dependencias.bodegaDeFacturas.ligar(operador, {
    ...{ documentoDeCompraId: documento.id, verCostos },
    lineas: conEntrada.map((parte) => lineaParaLaBodega(parte, entradas)),
    claveDeIdempotencia: solicitud.claveDeIdempotencia,
    motivoDeLaDiferencia: solicitud.motivoDeLaDiferencia,
  });
  if (hecha.ligaId === null) return { ...nada, avisos: [...hecha.avisos, NADA_EN_BODEGA] };
  return { ...hecha, partes: new Set(conEntrada) };
}
