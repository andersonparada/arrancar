import type { EntradaPorFacturar, PrecioDelVale } from '../../servicios/por-facturar.api';
import { esPrecio } from './edicion-de-me-llego';

export interface EdicionDePrecio {
  orden: number;
  nombre: string;
  monto: string;
  precioConIva: boolean;
}

export const preciosNuevos = (entrada: EntradaPorFacturar): EdicionDePrecio[] =>
  entrada.sinPrecio.map((r) => ({
    orden: r.orden,
    nombre: `${r.articuloNombre} (${Number(r.cantidad)} ${r.unidadBaseNombre})`,
    monto: r.montoEscrito ?? '',
    precioConIva: true,
  }));

export function erroresDelPrecio(precios: EdicionDePrecio[]): Record<string, string> {
  const errores: Record<string, string> = {};
  for (const p of precios)
    if (!esPrecio(p.monto)) errores[String(p.orden)] = 'Escriba el total de la línea en quetzales.';
  return errores;
}

export const preciosSolicitados = (precios: EdicionDePrecio[]): (PrecioDelVale & { orden: number })[] =>
  precios.map(({ orden, monto, precioConIva }) => ({ orden, monto: monto.trim(), precioConIva, combustible: null }));
