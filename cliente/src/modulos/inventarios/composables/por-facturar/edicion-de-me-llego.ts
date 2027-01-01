import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDeMeLlego, PrecioDelVale } from '../../servicios/por-facturar.api';

/** Lo que se dice del precio de una línea del vale. */
export interface PrecioEscrito {
  /** El total de la línea como lo dice el vale; vacío si no trae precio. */
  monto: string;
  precioConIva: boolean;
  combustibleId: string | null;
  galones: string;
}

export interface EdicionDeRenglonLlegado extends PrecioEscrito {
  clave: number;
  articuloId: string | null;
  cantidad: string;
  unidadId: string | null;
  loteId: string | null;
  /** «Es un lote nuevo»: viene en la etiqueta y aún no está en el artículo. */
  conLoteNuevo: boolean;
  loteCodigo: string;
  loteVencimiento: string;
}

export interface EdicionDeMeLlego {
  fecha: string;
  bodegaId: string | null;
  proveedorId: string | null;
  numeroDeVale: string;
  recibidoPor: string;
  observaciones: string;
  renglones: EdicionDeRenglonLlegado[];
}

let siguiente = 0;

export const renglonLlegadoNuevo = (): EdicionDeRenglonLlegado => ({
  clave: ++siguiente,
  articuloId: null,
  cantidad: '',
  unidadId: null,
  loteId: null,
  conLoteNuevo: false,
  loteCodigo: '',
  loteVencimiento: '',
  monto: '',
  precioConIva: true,
  combustibleId: null,
  galones: '',
});

export const meLlegoNuevo = (hoy: string, recibidoPor: string): EdicionDeMeLlego => ({
  fecha: hoy,
  bodegaId: null,
  proveedorId: null,
  numeroDeVale: '',
  recibidoPor,
  observaciones: '',
  renglones: [renglonLlegadoNuevo()],
});

export const esCantidad = (valor: string): boolean => /^\d+(\.\d{1,4})?$/.test(valor.trim()) && Number(valor) > 0;

export const esPrecio = (valor: string): boolean => /^\d+(\.\d{1,2})?$/.test(valor.trim()) && Number(valor) > 0;

export function precioDe(renglon: PrecioEscrito): PrecioDelVale | null {
  const monto = renglon.monto.trim();
  if (!monto) return null;
  const { combustibleId, galones, precioConIva } = renglon;
  const combustible = combustibleId ? { combustibleId, galones: galones.trim() } : null;
  return { monto, precioConIva, combustible };
}

type Errores = Record<string, string>;

export function erroresDelPrecioEscrito({ monto, combustibleId, galones }: PrecioEscrito): Errores {
  if (!monto.trim()) return {};
  if (!esPrecio(monto)) return { monto: 'Escriba el total del vale en quetzales, o déjelo vacío.' };
  return combustibleId && !esCantidad(galones) ? { galones: 'Escriba los galones.' } : {};
}

/** Lo que pide el artículo elegido sobre sus lotes. */
export interface LotesDelArticulo {
  llevaLotes: boolean;
  pideVencimiento: boolean;
}

function erroresDelLote(renglon: EdicionDeRenglonLlegado, lotes: LotesDelArticulo): Errores {
  if (!lotes.llevaLotes) return {};
  if (!renglon.conLoteNuevo) return renglon.loteId ? {} : { loteId: 'Elija el lote o marque «Es un lote nuevo».' };
  const errores: Errores = {};
  if (!renglon.loteCodigo.trim()) errores.loteCodigo = 'Escriba el lote que viene en la etiqueta.';
  if (lotes.pideVencimiento && !renglon.loteVencimiento) errores.loteVencimiento = 'Escriba cuándo vence.';
  return errores;
}

export function erroresDelRenglon(renglon: EdicionDeRenglonLlegado, indice: number, lotes: LotesDelArticulo): Errores {
  const errores = { ...erroresDelPrecioEscrito(renglon), ...erroresDelLote(renglon, lotes) };
  if (!renglon.articuloId) errores.articuloId = 'Elija el producto que llegó.';
  if (!esCantidad(renglon.cantidad)) errores.cantidad = 'Escriba cuánto llegó, con un número mayor que cero.';
  return Object.fromEntries(Object.entries(errores).map(([campo, texto]) => [`renglones.${indice}.${campo}`, texto]));
}

export function erroresDeMeLlego(edicion: EdicionDeMeLlego, lotesDe: (id: string | null) => LotesDelArticulo): Errores {
  const errores: Errores = {};
  if (!edicion.proveedorId) errores.proveedorId = 'Elija quién lo trajo.';
  if (!edicion.bodegaId) errores.bodegaId = 'Elija a qué bodega entra.';
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha en que llegó.';
  edicion.renglones.forEach((r, i) => Object.assign(errores, erroresDelRenglon(r, i, lotesDe(r.articuloId))));
  return errores;
}

const loteNuevoDe = ({ conLoteNuevo, loteCodigo, loteVencimiento }: EdicionDeRenglonLlegado) =>
  conLoteNuevo
    ? { codigo: loteCodigo.trim(), fechaDeVencimiento: textoONulo(loteVencimiento), fechaDeFabricacion: null }
    : null;

export const datosDeMeLlego = (edicion: EdicionDeMeLlego, clave: string): DatosDeMeLlego => ({
  fecha: edicion.fecha,
  bodegaId: edicion.bodegaId ?? '',
  proveedorId: edicion.proveedorId ?? '',
  numeroDeVale: textoONulo(edicion.numeroDeVale),
  recibidoPor: textoONulo(edicion.recibidoPor),
  observaciones: textoONulo(edicion.observaciones),
  claveDeIdempotencia: clave,
  renglones: edicion.renglones.map((r) => ({
    articuloId: r.articuloId ?? '',
    loteId: r.conLoteNuevo ? null : r.loteId,
    loteNuevo: loteNuevoDe(r),
    cantidad: r.cantidad.trim(),
    unidadId: r.unidadId,
    precio: precioDe(r),
  })),
});

interface Nombres {
  proveedor: string;
  bodega: string;
  articulos: (id: string | null) => string;
  unidades: (articuloId: string | null, unidadId: string | null) => string;
}

/** Lo que va a pasar, para confirmarlo en una mirada: un producto por renglón y la bodega siempre. */
export function resumenDeMeLlego(edicion: EdicionDeMeLlego, nombres: Nombres): string {
  const lineas = edicion.renglones.map(
    (r) => `${nombres.articulos(r.articuloId)}: ${r.cantidad.trim()} ${nombres.unidades(r.articuloId, r.unidadId)}`,
  );
  const sinPrecio = edicion.renglones.some((r) => !r.monto.trim());
  const destino = sinPrecio
    ? 'Se usará el último precio conocido. Si algún producto no tiene, nada entra a la bodega hasta que alguien lo escriba.'
    : 'Entra a la bodega y queda por facturar.';
  return [nombres.proveedor, ...lineas, `Bodega: ${nombres.bodega}`, destino].join('\n');
}
