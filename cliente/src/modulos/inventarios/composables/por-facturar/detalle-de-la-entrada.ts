import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { EntradaPorFacturar, PendientePorFacturar } from '../../servicios/por-facturar.api';
import { ETIQUETAS_DE_SITUACION, estaPendiente } from './senales';
import { OPCIONES_DE_BAJA } from './edicion-de-cierres';

export function datosDeLaEntrada(entrada: EntradaPorFacturar, verCostos: boolean): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Proveedor', valor: entrada.proveedorNombre },
    { etiqueta: 'Estado', valor: ETIQUETAS_DE_SITUACION[entrada.situacion] },
    { etiqueta: 'Fecha en que llegó', valor: formatearFecha(entrada.fecha) },
    { etiqueta: 'Bodega', valor: entrada.bodegaNombre ?? '' },
    { etiqueta: 'Número de vale', valor: entrada.numeroDeVale ?? 'Sin vale' },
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

const conUnidad = (cantidad: string, unidad: string) => `${formatearCantidad(cantidad)} ${unidad}`.trim();

const ORIGENES = { orden: 'de la orden', ultima_compra: 'según la última compra', promedio: 'al promedio' };

const textoDelCosto = (costo: string, origen: PendientePorFacturar['origenDelCosto'] = 'escrito') =>
  `costo ${formatearMonto(costo)}${origen === 'escrito' ? '' : ` (estimado ${ORIGENES[origen]})`}`;

/** Lo que llegó: lo que ya está en la bodega (con lo que falta de factura) y lo que espera precio. */
export function lineasDeLaEntrada(entrada: EntradaPorFacturar, verCostos = false): LineaDeLaEntrada[] {
  const enBodega = entrada.renglones.map((r) => {
    const saldo = entrada.porFacturar.find((p) => p.movimientoId === r.movimientoId);
    const pendiente = saldo?.porFacturar ?? '0';
    const partes = [conUnidad(r.cantidad, r.unidadBaseNombre)];
    if (Number(pendiente) > 0) partes.push(`sin factura ${conUnidad(pendiente, r.unidadBaseNombre)}`);
    if (verCostos && r.costoTotal) partes.push(textoDelCosto(r.costoTotal, saldo?.origenDelCosto));
    return { clave: r.movimientoId, nombre: r.articuloNombre, texto: partes.join(' · ') };
  });
  const sinPrecio = entrada.sinPrecio.map((r) => ({
    clave: `sin-precio-${r.orden}`,
    nombre: r.articuloNombre,
    texto: `${conUnidad(r.cantidad, r.unidadBaseNombre)} · falta el precio: no ha entrado a la bodega`,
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
    titulo: 'Ligada a una factura',
    texto: formatearFecha(liga.fecha),
  }));
}

const textoDeClase = (clase: string) => OPCIONES_DE_BAJA.find((o) => o.valor === clase)?.texto ?? clase;

export function posterioresDe(entrada: EntradaPorFacturar): Posterior[] {
  const bajas = [...new Map(entrada.bajas.map((b) => [b.bajaId, b])).values()].map((b): Posterior => ({
    clase: 'baja',
    id: b.bajaId,
    titulo: 'Dada de baja',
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
