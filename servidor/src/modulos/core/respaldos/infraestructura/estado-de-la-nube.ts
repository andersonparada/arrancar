import { z } from 'zod';
import type { EstadoDeLaNube } from '../aplicacion/puertos/registro-de-subidas.js';

const fecha = z.iso.datetime().transform((texto) => new Date(texto));
const motivo = z.enum(['origen', 'configuracion', 'red', 'credencial', 'reloj', 'rechazo', 'vencida', 'comprobacion']);

/** Lo que escribe el servicio `nube` y lee la aplicación. Sin secretos ni rutas. */
const esquema = z.object({
  horas_permitidas: z.number().int().min(1).max(744),
  ultima_copia_subida: fecha.nullable(),
  error: z.object({ en: fecha, motivo }).nullable(),
});

export function textoDelEstadoDeLaNube({ horasPermitidas, ultimaCopiaSubida, error }: EstadoDeLaNube): string {
  return `${JSON.stringify({ horas_permitidas: horasPermitidas, ultima_copia_subida: ultimaCopiaSubida, error })}\n`;
}

export function estadoDeLaNubeDe(texto: string): EstadoDeLaNube | null {
  try {
    const revisado = esquema.safeParse(JSON.parse(texto));
    if (!revisado.success) return null;
    const { horas_permitidas, ultima_copia_subida, error } = revisado.data;
    return { horasPermitidas: horas_permitidas, ultimaCopiaSubida: ultima_copia_subida, error };
  } catch {
    return null;
  }
}
