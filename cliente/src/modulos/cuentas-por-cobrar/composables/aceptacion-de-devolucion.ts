/** Lo que firma quien responde por el turno de donde sale una devolución. Sin Vue: solo llama a la API. */
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { apiAutorizaciones } from '../servicios/autorizaciones.api';
import { hashDeLaOperacion } from './hash-de-autorizacion';
import type { Credenciales } from './usar-cobro';

export interface Salida {
  medioId: string;
  /** En quetzales como texto. */
  monto: string;
}

export interface AceptacionPedida {
  cajaId: string;
  turnoId: string;
  /** La venta o el recibo que se anula. */
  documentoId: string;
  salidas: readonly Salida[];
}

const centavosDe = (salida: Salida) => aCentavos(salida.monto) ?? 0;

/** La misma fórmula del servidor: `turno|documento|medio:centavos,...`, con los medios ordenados. */
export function referenciaDeAceptacion({ turnoId, documentoId, salidas }: AceptacionPedida): string {
  const porMedio = new Map<string, number>();
  salidas.forEach((s) => porMedio.set(s.medioId, (porMedio.get(s.medioId) ?? 0) + centavosDe(s)));
  const medios = [...porMedio].sort(([a], [b]) => a.localeCompare(b)).map(([medio, monto]) => `${medio}:${monto}`);
  return [turnoId, documentoId, medios.join(',')].join('|');
}

/** El id de la aceptación; `null` si no se escribió usuario (quien autoriza la anulación responde por el turno). */
export async function solicitarAceptacion(pedida: AceptacionPedida, quien: Credenciales): Promise<string | null> {
  if (!quien.usuario.trim()) return null;
  const operacion = {
    accion: 'aceptar_devolucion' as const,
    cajaId: pedida.cajaId,
    referencia: referenciaDeAceptacion(pedida),
    monto: centavosATexto(pedida.salidas.reduce((suma, s) => suma + centavosDe(s), 0)),
  };
  const hashDeOperacion = await hashDeLaOperacion(operacion);
  return (await apiAutorizaciones.solicitar({ ...operacion, hashDeOperacion, ...quien })).autorizacionId;
}
