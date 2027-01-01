import { sinCerosFinales } from '../compartido/cantidades';
import type { EntradaPorFacturar, PrecioDelVale } from '../../servicios/por-facturar.api';
import { textoDeCantidad } from './en-unidad-escrita';
import { erroresDelPrecioEscrito, esPrecio, precioDe, type PrecioEscrito } from './edicion-de-me-llego';

export interface EdicionDePrecio extends PrecioEscrito {
  orden: number;
  nombre: string;
}

/** Cada línea anotada, con lo que ya se había dicho de su precio: completarlo no debe perder el IVA ni los galones. */
export const preciosNuevos = (entrada: EntradaPorFacturar): EdicionDePrecio[] =>
  entrada.sinPrecio.map((r) => ({
    orden: r.orden,
    nombre: `${r.articuloNombre}: ${textoDeCantidad(r, { base: r.unidadBaseNombre, escrita: r.unidadEscritaSimbolo })}`,
    monto: r.montoEscrito ?? '',
    precioConIva: r.precioConIva,
    combustibleId: r.combustibleId,
    galones: sinCerosFinales(r.galones),
  }));

/** Los errores de cada línea, por `orden.campo`; aquí el monto sí es obligatorio. */
export function erroresDelPrecio(precios: EdicionDePrecio[]): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const p of precios) {
    const propios = erroresDelPrecioEscrito(p);
    if (!esPrecio(p.monto)) propios.monto = 'Escriba el total de la línea en quetzales.';
    for (const [campo, texto] of Object.entries(propios)) errores[`${p.orden}.${campo}`] = texto;
  }
  return errores;
}

export const preciosSolicitados = (precios: EdicionDePrecio[]): (PrecioDelVale & { orden: number })[] =>
  precios.map((precio) => ({ orden: precio.orden, ...precioDe(precio)! }));
