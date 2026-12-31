import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { EntradaPorFacturar, PendientePorFacturar } from '../../servicios/por-facturar.api';
import { ETIQUETAS_DE_SITUACION, estaPendiente } from './senales';
import { OPCIONES_DE_BAJA } from './edicion-de-cierres';
import { textoDeCantidad, textoEnUnidadEscrita } from './en-unidad-escrita';

export function datosDeLaEntrada(entrada: EntradaPorFacturar, verCostos: boolean): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Proveedor', valor: entrada.proveedorNombre },
    { etiqueta: 'Estado', valor: ETIQUETAS_DE_SITUACION[entrada.situacion] },
    { etiqueta: 'Fecha en que llegó', valor: formatearFecha(entrada.fecha) },
    { etiqueta: 'Bodega', valor: entrada.bodegaNombre ?? '' },
    { etiqueta: 'Número de vale o envío', valor: entrada.numeroDeVale ?? 'Sin vale' },
    { etiqueta: 'Recibido por', valor: entrada.entregadoA ?? 'No se anotó' },
  ];
  if (verCostos && entrada.ivaEstimado && estaPendiente(entrada))
    detalles.push({ etiqueta: 'IVA estimado', valor: formatearMonto(entrada.ivaEstimado) });
  if (entrada.observaciones) detalles.push({ etiqueta: 'Observaciones', valor: entrada.observaciones });
  return detalles;
}

export interface LineaDeLaEntrada {
  clave: string;
  nombre: string;
  texto: string;
}

const ORIGENES = { orden: 'de la orden', ultima_compra: 'según la última compra', promedio: 'al promedio' };

const textoDelCosto = (costo: string, origen: PendientePorFacturar['origenDelCosto'] = 'escrito') =>
  `costo ${formatearMonto(costo)}${origen === 'escrito' ? '' : ` (estimado ${ORIGENES[origen]})`}`;

type Renglon = EntradaPorFacturar['renglones'][number];

function textoDeLoQueEntro(entrada: EntradaPorFacturar, r: Renglon, verCostos: boolean): string {
  const saldo = entrada.porFacturar.find((p) => p.movimientoId === r.movimientoId);
  const unidades = { base: r.unidadBaseNombre, escrita: r.unidadEscritaSimbolo };
  const partes = [textoDeCantidad(r, unidades)];
  if (Number(saldo?.porFacturar ?? '0') > 0)
    partes.push(`sin factura ${textoEnUnidadEscrita(saldo!.porFacturar, r, unidades)}`);
  if (verCostos && r.costoTotal) partes.push(textoDelCosto(r.costoTotal, saldo?.origenDelCosto));
  return partes.join(' · ');
}

/** Lo que llegó: lo que ya está en la bodega (con lo que falta de factura) y lo que espera precio. */
export function lineasDeLaEntrada(entrada: EntradaPorFacturar, verCostos = false): LineaDeLaEntrada[] {
  const enBodega = entrada.renglones.map((r) => ({
    clave: r.movimientoId,
    nombre: r.articuloNombre,
    texto: textoDeLoQueEntro(entrada, r, verCostos),
  }));
  const sinPrecio = entrada.sinPrecio.map((r) => ({
    clave: `sin-precio-${r.orden}`,
    nombre: r.articuloNombre,
    texto: `${textoDeCantidad(r, { base: r.unidadBaseNombre, escrita: r.unidadEscritaSimbolo })} · falta el precio: no ha entrado a la bodega`,
  }));
  return [...enBodega, ...sinPrecio];
}

export type ClaseDeMovimientoPosterior = 'liga' | 'baja' | 'devolucion';

/** Una liga, baja o devolución de la entrada, que se puede deshacer. */
export interface Posterior {
  clase: ClaseDeMovimientoPosterior;
  id: string;
  titulo: string;
  texto: string;
}

function ligas({ ligas: todas }: EntradaPorFacturar): Posterior[] {
  const porId = new Map(todas.map((liga) => [liga.ligaId, liga]));
  return [...porId.values()].map((liga) => ({
    clase: 'liga',
    id: liga.ligaId,
    titulo: 'Ya tiene factura',
    texto: formatearFecha(liga.fecha),
  }));
}

const textoDeClase = (clase: string) => OPCIONES_DE_BAJA.find((o) => o.valor === clase)?.texto ?? clase;

export function posterioresDe(entrada: EntradaPorFacturar): Posterior[] {
  const bajas = [...new Map(entrada.bajas.map((b) => [b.bajaId, b])).values()].map((b): Posterior => ({
    clase: 'baja',
    id: b.bajaId,
    titulo: 'No se va a pagar',
    texto: `${formatearFecha(b.fecha)} · ${textoDeClase(b.claseDeBaja)} · ${b.motivo}`,
  }));
  const devoluciones = entrada.devoluciones.map((d): Posterior => ({
    clase: 'devolucion',
    id: d.documentoId,
    titulo: `Devolución n.º ${d.numero}`,
    texto: [formatearFecha(d.fecha), d.motivo, d.seLaLlevo && `se la llevó ${d.seLaLlevo}`].filter(Boolean).join(' · '),
  }));
  return [...ligas(entrada), ...bajas, ...devoluciones];
}
