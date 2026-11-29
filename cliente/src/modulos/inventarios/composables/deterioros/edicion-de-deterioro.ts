import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import type { DatosDeDeterioro } from '../../servicios/deterioros.api';

/** Lo que muestra cada campo de la ventana mientras se registra un deterioro. */
export interface EdicionDeDeterioro {
  abierta: boolean;
  articuloId: string | null;
  fecha: string;
  cantidadEvaluada: string;
  valorNetoRealizableUnitario: string;
  motivo: string;
}

const dos = (n: number) => String(n).padStart(2, '0');

/** El último día del mes anterior al de `hoy` (`AAAA-MM-DD`): el cierre que normalmente se está estimando. */
export function ultimoDiaDelMesAnterior(hoy: Date = new Date()): string {
  const ultimo = new Date(hoy.getFullYear(), hoy.getMonth(), 0);
  return `${ultimo.getFullYear()}-${dos(ultimo.getMonth() + 1)}-${dos(ultimo.getDate())}`;
}

/** Si la fecha (`AAAA-MM-DD`) es el último día de su mes. */
export function esUltimoDiaDelMes(fecha: string): boolean {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  if (!anio || !mes || !dia) return false;
  return new Date(anio, mes, 0).getDate() === dia;
}

/** La ventana abierta, con la fecha del último cierre y sin lo demás. */
export const edicionDeDeterioroNueva = (hoy?: Date): EdicionDeDeterioro => ({
  abierta: true,
  articuloId: null,
  fecha: ultimoDiaDelMesAnterior(hoy),
  cantidadEvaluada: '',
  valorNetoRealizableUnitario: '',
  motivo: '',
});

const texto = (valor: string | number | null): string => String(valor ?? '').trim();
const CANTIDAD = /^\d+(\.\d{1,4})?$/;
const VNR = /^\d+(\.\d{1,6})?$/;

/** El error de la fecha: obligatoria y último día de un mes. */
function errorDeFecha(fecha: string): string | undefined {
  if (!fecha) return 'Indique el último día del mes que está cerrando.';
  return esUltimoDiaDelMes(fecha) ? undefined : 'La fecha debe ser el último día de un mes.';
}

/** Lo que falta o está mal, con cómo corregirlo; el servidor vuelve a revisar todo. */
export function erroresDeDeterioro(edicion: EdicionDeDeterioro): Record<string, string> {
  const candidatos: Record<string, string | undefined> = {
    articuloId: edicion.articuloId ? undefined : 'Elija el artículo que va a evaluar.',
    fecha: errorDeFecha(edicion.fecha),
    cantidadEvaluada: CANTIDAD.test(texto(edicion.cantidadEvaluada))
      ? undefined
      : 'Escriba la cantidad (0 o más, hasta 4 decimales): toda la existencia a esa fecha.',
    valorNetoRealizableUnitario: VNR.test(texto(edicion.valorNetoRealizableUnitario))
      ? undefined
      : 'Escriba el valor neto realizable por unidad (0 o más, hasta 6 decimales).',
    motivo: edicion.motivo.trim() ? undefined : 'Escriba el motivo: por qué el artículo vale menos de lo que costó.',
  };
  return Object.fromEntries(Object.entries(candidatos).filter(([, error]) => error)) as Record<string, string>;
}

/** Lo que se manda al servidor: sin monto, para que lo calcule él. */
export const datosDeDeterioro = (edicion: EdicionDeDeterioro): DatosDeDeterioro => ({
  articuloId: edicion.articuloId ?? '',
  fecha: edicion.fecha,
  cantidadEvaluada: texto(edicion.cantidadEvaluada),
  valorNetoRealizableUnitario: texto(edicion.valorNetoRealizableUnitario),
  motivo: edicion.motivo.trim(),
});

/** Ayuda de «Cantidad evaluada»: el servidor exige que coincida con el saldo del kardex a esa fecha. */
export function ayudaDeCantidadEvaluada(existencia: string | null): string {
  const regla =
    'Debe ser igual a la existencia del kardex a esa fecha. Si su conteo difiere, registre primero el ajuste de inventario (faltante o sobrante con su causa) y luego el deterioro.';
  return existencia === null
    ? `Toda la existencia del artículo en la empresa a esa fecha, en su unidad base. ${regla}`
    : `A esa fecha el kardex tiene ${formatearCantidadDeInventario(existencia)} (incluye lo que viaja entre bodegas). ${regla}`;
}
