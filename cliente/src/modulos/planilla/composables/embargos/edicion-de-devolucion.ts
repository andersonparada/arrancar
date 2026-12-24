import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { ResumenDeResoluciones } from '../../servicios/embargos.tipos';
import { avisoDeFirmeza } from './edicion-de-resolucion';

export interface EdicionDeDevolucion {
  resolucionId: string | null;
  monto: string;
  motivo: string;
}

/** Con una sola resolución que ordene devolver, ya viene elegida; el monto propuesto es lo más que se puede pedir. */
export function devolucionNueva(resumen: ResumenDeResoluciones | null): EdicionDeDevolucion {
  const sirven = resumen?.resoluciones.filter(({ sirveParaDevolver }) => sirveParaDevolver) ?? [];
  const hay = Number(resumen?.porSolicitar ?? 0) > 0;
  return {
    resolucionId: sirven.length === 1 ? sirven[0]!.id : null,
    monto: hay ? resumen!.porSolicitar : '',
    motivo: '',
  };
}

const MONTO = /^\d+(\.\d{1,2})?$/;
const centavos = (texto: string): number => Math.round(Number(texto) * 100);

function errorDelMonto(escrito: string, maximo: string): string | null {
  const monto = sinMiles(escrito.trim());
  if (!MONTO.test(monto) || Number(monto) <= 0) return 'Escriba cuánto se pide devolver, por ejemplo 150.00.';
  return centavos(monto) > centavos(maximo) ? `Lo más que se puede pedir es ${formatearMonto(maximo)}.` : null;
}

export function erroresDeDevolucion(edicion: EdicionDeDevolucion, maximo: string): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.resolucionId) errores.resolucionId = 'Elija la resolución que ordena devolver.';
  const monto = errorDelMonto(edicion.monto, maximo);
  if (monto) errores.monto = monto;
  const largo = edicion.motivo.trim().length;
  if (largo < 10 || largo > 300) errores.motivo = 'Escriba el motivo (de 10 a 300 letras).';
  return errores;
}

export const datosDeDevolucion = (edicion: EdicionDeDevolucion) => ({
  resolucionId: edicion.resolucionId!,
  monto: sinMiles(edicion.monto.trim()),
  motivo: edicion.motivo.trim(),
});

/** Lo que se confirma antes de pedirla, con el aviso de la resolución elegida si no consta firme. */
export function resumenDeLaDevolucion(
  edicion: EdicionDeDevolucion,
  persona: string,
  resumen: ResumenDeResoluciones | null,
): string {
  const elegida = resumen?.resoluciones.find(({ id }) => id === edicion.resolucionId) ?? null;
  const aviso = avisoDeFirmeza('devolver', elegida);
  const mensaje = `Se pide devolver ${formatearMonto(sinMiles(edicion.monto))} a ${persona}. Todavía no se devuelve nada: primero lo autoriza otra persona y después una distinta de quien autorizó lo registra en «Reintegros».`;
  return aviso ? `${mensaje} ${aviso}` : mensaje;
}
