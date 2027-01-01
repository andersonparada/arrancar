import type { OpcionesDeOrden } from '../../servicios/ordenes.api';
import type { FormularioDeOrden, RenglonDeOrden } from './edicion-de-orden';

/** Lo que falta antes de guardar, dicho como se corrige; vacío si se puede enviar al servidor. */
export function faltantesDe(f: FormularioDeOrden, opciones: OpcionesDeOrden): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!f.proveedorId) errores.proveedorId = 'Elija a quién le pide.';
  if (opciones.localidadObligatoria && !f.localidadId) errores.localidadId = 'Elija para qué localidad es.';
  f.lineas.forEach((linea, i) => {
    if (!linea.descripcion.trim()) errores[`lineas.${i}.descripcion`] = 'Escriba qué pide.';
    if (!linea.conceptoId) errores[`lineas.${i}.conceptoId`] = 'Elija para qué es.';
    if (!(Number(linea.cantidad) > 0)) errores[`lineas.${i}.cantidad`] = 'Escriba cuánto pide.';
  });
  return errores;
}

/** Suma informativa de lo escrito; `null` si alguna línea no tiene precio ni estimado. El total lo calcula el servidor. */
export function sumaEscrita(lineas: RenglonDeOrden[]): number | null {
  let suma = 0;
  for (const { cantidad, precioUnitario, montoEstimado } of lineas) {
    const monto = precioUnitario ? Number(cantidad) * Number(precioUnitario) : Number(montoEstimado || Number.NaN);
    if (!Number.isFinite(monto)) return null;
    suma += monto;
  }
  return suma > 0 ? suma : null;
}
