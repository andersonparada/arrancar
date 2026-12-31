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

export function erroresDelRenglon(renglon: EdicionDeRenglonLlegado, indice: number, llevaLotes: boolean): Errores {
  const errores = erroresDelPrecioEscrito(renglon);
  if (!renglon.articuloId) errores.articuloId = 'Elija el producto que llegó.';
  if (!esCantidad(renglon.cantidad)) errores.cantidad = 'Escriba cuánto llegó, con un número mayor que cero.';
  if (llevaLotes && !renglon.loteId) errores.loteId = 'Elija el lote; si es nuevo, créelo en el artículo.';
  return Object.fromEntries(Object.entries(errores).map(([campo, texto]) => [`renglones.${indice}.${campo}`, texto]));
}

export function erroresDeMeLlego(edicion: EdicionDeMeLlego, llevaLotes: (id: string | null) => boolean): Errores {
  const errores: Errores = {};
  if (!edicion.proveedorId) errores.proveedorId = 'Elija quién lo trajo.';
  if (!edicion.bodegaId) errores.bodegaId = 'Elija a qué bodega entra.';
  if (!edicion.fecha) errores.fecha = 'Escriba la fecha en que llegó.';
  edicion.renglones.forEach((r, i) => Object.assign(errores, erroresDelRenglon(r, i, llevaLotes(r.articuloId))));
  return errores;
}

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
    loteId: r.loteId,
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

/** Lo que va a pasar, para confirmarlo en una mirada. */
export function resumenDeMeLlego(edicion: EdicionDeMeLlego, nombres: Nombres): string {
  const lineas = edicion.renglones.map(
    (r) => `${nombres.articulos(r.articuloId)}: ${r.cantidad.trim()} ${nombres.unidades(r.articuloId, r.unidadId)}`,
  );
  const sinPrecio = edicion.renglones.some((r) => !r.monto.trim());
  const destino = sinPrecio
    ? 'Sin precio en el vale, se usa el último precio que se conozca; si no hay ninguno, no entra a la bodega hasta que se escriba.'
    : `Entra a ${nombres.bodega} y queda por facturar.`;
  return `${nombres.proveedor}. ${lineas.join('; ')}. ${destino}`;
}
