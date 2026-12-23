import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto, formatearSiNo, formatearTexto } from '@/modulos/core/utilidades/formato';
import { esDeOtroOrigen, type ClaseSinAnulacionPropia, type Documento } from '../../servicios/documentos.api';
import {
  ETIQUETAS_DE_CAUSA,
  ETIQUETAS_DE_CLASE,
  ETIQUETAS_DE_DESTINO,
  ETIQUETAS_DE_ESTADO,
} from '../compartido/etiquetas';

/**
 * El permiso que anula cada clase de documento; el servidor valida el mismo. El documento de un ajuste no se anula
 * aquí (se anula el ajuste) ni el de una venta (la anula Ventas y cobros).
 */
export const PERMISO_DE_ANULACION: Record<Exclude<Documento['clase'], ClaseSinAnulacionPropia>, string> = {
  entrada_manual: 'inventarios.entradas.anular',
  salida_por_consumo: 'inventarios.salidas.anular',
  recepcion_de_compra: 'inventarios.recepciones.anular',
  devolucion_a_proveedor: 'inventarios.recepciones.anular',
  rebaja_de_costo: 'inventarios.recepciones.anular',
  salida_de_traslado: 'inventarios.traslados.anular',
  entrada_de_traslado: 'inventarios.traslados.anular',
  salida_especial: 'inventarios.salidas-especiales.anular',
  costo_adicional: 'inventarios.costos-adicionales.anular',
  devolucion_de_obra: 'inventarios.devoluciones-de-obra.anular',
};

/** El permiso para anular el documento desde su ficha, o `null` si se anula desde otra pantalla o desde el módulo que lo ordenó. */
export const permisoParaAnularDocumento = (documento: Pick<Documento, 'clase' | 'moduloDeOrigen'>): string | null =>
  documento.moduloDeOrigen || esDeOtroOrigen(documento.clase) ? null : PERMISO_DE_ANULACION[documento.clase];

/** Lo que dice la factura FEL de una salida especial, o `null` si todavía no se anotó. */
export function textoDeLaFel(documento: Pick<Documento, 'serieFel' | 'numeroFel' | 'autorizacionFel'>): string | null {
  if (!documento.numeroFel) return null;
  const numero = documento.serieFel ? `${documento.serieFel}-${documento.numeroFel}` : documento.numeroFel;
  return documento.autorizacionFel ? `${numero} (autorización ${documento.autorizacionFel})` : numero;
}

/** «Entrada n.º 12». */
export const tituloDeDocumento = (documento: Pick<Documento, 'clase' | 'numero'>): string =>
  `${ETIQUETAS_DE_CLASE[documento.clase]} n.º ${documento.numero}`;

/** Lo que explica por qué o para qué es el documento: la causa de una entrada o el destino de una salida. */
export function motivoDelDocumento(documento: Documento): string {
  if (documento.bodegaDeDestinoNombre) return `Hacia ${documento.bodegaDeDestinoNombre}`;
  if (documento.causa) return ETIQUETAS_DE_CAUSA[documento.causa];
  if (documento.destino) return ETIQUETAS_DE_DESTINO[documento.destino];
  return '';
}

const ES_DE_TRASLADO: ReadonlySet<Documento['clase']> = new Set(['salida_de_traslado', 'entrada_de_traslado']);

/** A dónde lleva la tarjeta: los traslados tienen su propia ficha (la boleta); el resto, la del movimiento. */
export const destinoDeLaFicha = (documento: Pick<Documento, 'clase' | 'id'>) => ({
  name: ES_DE_TRASLADO.has(documento.clase) ? 'inventarios.traslados.ficha' : 'inventarios.movimientos.ficha',
  params: { documentoId: documento.id },
});

/** Lo que muestra la tarjeta de una lista de documentos. */
export const detallesDeLaTarjeta = (documento: Documento): DetalleDeRegistro[] => [
  { etiqueta: 'Fecha', valor: formatearFecha(documento.fecha) },
  { etiqueta: 'Bodega', valor: formatearTexto(documento.bodegaNombre) },
  { etiqueta: 'Motivo', valor: formatearTexto(motivoDelDocumento(documento)) },
  ...(documento.costoTotal !== null ? [{ etiqueta: 'Costo total', valor: formatearMonto(documento.costoTotal) }] : []),
];

/** La salida especial que ordenó otro módulo solo puede venir de una venta anulada; no se anula desde Inventarios. */
const origenDelDocumento = ({ clase, moduloDeOrigen }: Documento): string | null =>
  clase === 'salida_especial' && moduloDeOrigen ? 'Por venta anulada (no se anula desde Inventarios)' : null;

/** Lo que muestra la ficha del documento, con lo que solo aplica a entradas o salidas cuando lo tienen. */
export function detallesDeLaFicha(documento: Documento): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Fecha', valor: formatearFecha(documento.fecha) },
    { etiqueta: 'Bodega', valor: formatearTexto(documento.bodegaNombre) },
    { etiqueta: 'Estado', valor: ETIQUETAS_DE_ESTADO[documento.estado] },
  ];
  const opcionales: [string, string | null][] = [
    ['Origen', origenDelDocumento(documento)],
    ['Motivo', motivoDelDocumento(documento) || null],
    ['Soporte', documento.soporte],
    ['Concepto de gasto', documento.conceptoDeGastoNombre],
    ['Factura FEL', textoDeLaFel(documento)],
    ['Entregado a', documento.entregadoA],
    ['Observaciones', documento.observaciones],
    ['Motivo de la anulación', documento.motivoDeAnulacion],
  ];
  for (const [etiqueta, valor] of opcionales) if (valor) detalles.push({ etiqueta, valor });
  if (documento.requiereFactura) detalles.push({ etiqueta: 'Requiere factura', valor: formatearSiNo(true) });
  if (documento.costoTotal !== null)
    detalles.push({ etiqueta: 'Costo total', valor: formatearMonto(documento.costoTotal) });
  return detalles;
}
