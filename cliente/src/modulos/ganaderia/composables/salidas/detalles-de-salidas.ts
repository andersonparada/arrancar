import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Baja } from '../../servicios/bajas.api';
import type { Compra, FichaDeCompra } from '../../servicios/compras.api';
import type { Venta } from '../../servicios/ventas.api';
import { nombreDeLaUnidad, precioPorUnidad, type UnidadDePeso } from '../animales/conversion-de-peso';
import { cabezasDeCategoria } from '../animales/textos-de-animales';
import { textoDeCabezas } from '../cabezas/lotes-por-cabezas';
import { avisosDelLigado, resumenDelLigado } from './documento-ligado';
import { cuantosAnimales } from './edicion-de-numeros';
import {
  NOMBRES_DE_CAUSA,
  NOMBRES_DE_MODULO_DE_VENTA,
  NOMBRES_DE_SOPORTE,
  NOMBRES_DE_TIPO_DE_BAJA,
  numeroDeSalida,
} from './textos-de-salidas';

/** Un dato que solo se muestra si tiene valor. */
function siHay(etiqueta: string, valor: string | null | undefined, largo = false): DetalleDeRegistro[] {
  return valor ? [{ etiqueta, valor, largo }] : [];
}

/** El peso en la unidad de la empresa, para mostrarlo; viene de `usarUnidadDePeso().mostrar`. */
export type MostrarPeso = (kilos: string | null) => string;

/** El peso como lo muestra la empresa: con qué función y en qué unidad. */
export interface PesoDeLaEmpresa {
  mostrar: MostrarPeso;
  unidad: UnidadDePeso;
}

/** El precio de la venta por la unidad en que la empresa pesa; sin dato (o sin permiso) no se dice. */
function precioDeLaUnidad({ precioPorKg, moneda }: Venta, unidad: UnidadDePeso): DetalleDeRegistro[] {
  const valor = precioPorKg ? precio(precioPorUnidad(precioPorKg, unidad), moneda) : null;
  return siHay(`Precio por ${nombreDeLaUnidad(unidad)}`, valor);
}

/** Los datos comunes de una anulación: cuándo y por qué. */
function datosDeAnulacion(registro: { estado: string; motivoDeAnulacion: string | null }): DetalleDeRegistro[] {
  return registro.estado === 'anulado' ? siHay('Motivo de la anulación', registro.motivoDeAnulacion, true) : [];
}

/** El precio de una compra o venta, si el servidor lo mandó (sin el permiso de ver precios no viene). */
const precio = (monto: string | null | undefined, moneda: string | null | undefined): string | null =>
  monto ? formatearMonto(monto, moneda ?? undefined) : null;

/** Si el precio pactado lleva IVA; sin dato (o sin permiso de ver precios) no se dice nada. */
function textoDelIva(incluye: boolean | null | undefined): string | null {
  if (incluye === null || incluye === undefined) return null;
  return incluye ? 'Incluye IVA' : 'No incluye IVA';
}

/** Los lotes que recibieron cabezas de la compra (solo en la ficha). */
const textoDeLotes = (compra: Compra & Partial<Pick<FichaDeCompra, 'lineasDeLote'>>): string | null =>
  compra.lineasDeLote?.map((l) => `${l.loteCodigo} · ${cabezasDeCategoria(l.categoria, l.cabezas)}`).join(' · ') ||
  null;

/** Los que entraron o salieron: animales con arete o, si fueron de lotes, cabezas. */
const deCabezas = (cantidad: number, porLotes: boolean): DetalleDeRegistro =>
  porLotes
    ? { etiqueta: 'Cabezas', valor: textoDeCabezas(cantidad) }
    : { etiqueta: 'Animales', valor: cuantosAnimales(cantidad) };

/** Lo que muestra la tarjeta o la ficha de una compra. */
export function detallesDeCompra(compra: Compra, mostrarPeso: MostrarPeso, finca: string | null): DetalleDeRegistro[] {
  const guia = compra.guiaDeMovilizacion
    ? `${compra.guiaDeMovilizacion}${compra.fechaDeLaGuia ? ` del ${formatearFecha(compra.fechaDeLaGuia)}` : ''}`
    : 'Sin guía';
  return [
    { etiqueta: 'Fecha', valor: formatearFecha(compra.fecha) },
    { etiqueta: 'Vendedor', valor: compra.proveedor },
    ...siHay('Finca que recibe', finca),
    deCabezas(compra.cabezas, compra.porLotes),
    ...siHay('Lotes', textoDeLotes(compra)),
    ...siHay('Peso total', compra.pesoTotalKg ? mostrarPeso(compra.pesoTotalKg) : null),
    ...siHay('Precio pactado', precio(compra.precioTotal, compra.moneda)),
    ...siHay('El precio', textoDelIva(compra.precioIncluyeIva)),
    { etiqueta: 'Guía de movilización', valor: guia },
    ...siHay('Observaciones', compra.observaciones, true),
    ...datosDeAnulacion(compra),
  ];
}

/** «Factura F-503, 05/02/2027, Pedro Ruiz, Q1,500.00»; si no se pudo leer, de qué módulo es. */
function documentoDeLaVenta(venta: Venta): string {
  if (!venta.documentoDeVentaId) return 'Sin documento';
  const nombre = resumenDelLigado(venta) ?? NOMBRES_DE_MODULO_DE_VENTA[venta.moduloDelDocumento ?? 'libro-de-ventas'];
  return `${nombre}${venta.documentoAnulado ? ' (anulado)' : ''}`;
}

/**
 * La tarjeta de la lista dice además cuál es el documento y si es de otra persona o de otro monto; en la ficha eso va en
 * «Documento de la venta», aparte, y no se repite.
 */
export function detallesDeVentaEnLista(venta: Venta, peso: PesoDeLaEmpresa, finca: string | null): DetalleDeRegistro[] {
  return [
    ...detallesDeVenta(venta, peso, finca),
    // Entero: comprador y total van al final y no se recortan.
    { etiqueta: 'Documento de la venta', valor: documentoDeLaVenta(venta), largo: true },
    ...siHay('Revise', avisosDelLigado(venta).join(' '), true),
  ];
}

/** Los datos de la venta que comparten la ficha y la tarjeta de la lista. */
export function detallesDeVenta(venta: Venta, peso: PesoDeLaEmpresa, finca: string | null): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Fecha', valor: formatearFecha(venta.fecha) },
    { etiqueta: 'Comprador', valor: venta.cliente },
    ...siHay('Finca de origen', finca),
    deCabezas(venta.cabezas, venta.porLotes),
    ...siHay('Peso total', venta.pesoTotalKg ? peso.mostrar(venta.pesoTotalKg) : null),
    ...precioDeLaUnidad(venta, peso.unidad),
    ...siHay('Precio total', precio(venta.precioTotal, venta.moneda)),
    ...siHay('Guía de movilización', venta.guiaDeMovilizacion),
    ...siHay('Observaciones', venta.observaciones, true),
    ...datosDeAnulacion(venta),
  ];
}

/** Lo que muestra la tarjeta o la ficha de una baja. */
export function detallesDeBaja(baja: Baja, mostrarPeso: MostrarPeso): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Fecha', valor: formatearFecha(baja.fecha) },
    ...siHay('Animal', baja.animalArete),
    ...siHay('Cabezas', baja.loteId ? cabezasDeCategoria(baja.categoria ?? '', baja.cabezas) : null),
    { etiqueta: 'Cómo salió', valor: NOMBRES_DE_TIPO_DE_BAJA[baja.tipo] },
    ...siHay('Causa', baja.causa ? NOMBRES_DE_CAUSA[baja.causa] : null),
    ...siHay('Detalle', baja.detalleDeCausa, true),
    ...siHay('Peso', baja.pesoKg ? mostrarPeso(baja.pesoKg) : null),
    ...siHay('Venta', baja.ventaNumero === null ? null : `Venta ${baja.ventaNumero}`),
    ...siHay('Respaldo', baja.soporte === 'no_aplica' ? null : NOMBRES_DE_SOPORTE[baja.soporte]),
    ...(baja.retiroForzado
      ? [{ etiqueta: 'Retiro de carne', valor: 'Se saltó el retiro, con su motivo anotado' }]
      : []),
    ...siHay('Observaciones', baja.observaciones, true),
    ...datosDeAnulacion(baja),
  ];
}

/** El título de la tarjeta de una compra o de una venta: «Compra 12/2026». */
export const tituloDeCompra = (compra: Pick<Compra, 'numero' | 'anioDeNumero'>): string =>
  `Compra ${numeroDeSalida(compra.numero, compra.anioDeNumero)}`;

export const tituloDeVenta = (venta: Pick<Venta, 'numero' | 'anioDeNumero'>): string =>
  `Venta ${numeroDeSalida(venta.numero, venta.anioDeNumero)}`;

export const tituloDeBaja = (baja: Baja): string =>
  `${NOMBRES_DE_TIPO_DE_BAJA[baja.tipo]}${baja.animalArete ? ` de ${baja.animalArete}` : ''}`;

export const textoDelEstado = (estado: string): string | undefined => (estado === 'anulado' ? 'Anulada' : undefined);
