import { ErrorApi } from '@/modulos/core/servicios/cliente-http';

/**
 * Qué hacer cuando no se guardó (§11.3): `reintentar` (se cortó la señal o falló el servidor; el reintento lleva la misma
 * clave), `comparar` (ya había algo guardado), `motivo` (hay que decir por qué), `sesion` o `corregir` (lo demás).
 */
export interface FalloDelEnvio {
  tipo: 'reintentar' | 'comparar' | 'motivo' | 'sesion' | 'corregir';
  mensaje: string;
}

const PARA_COMPARAR = new Set(['dia_ya_anotado', 'clave_con_otro_contenido', 'dia_cambiado']);

export const SIN_GUARDAR = 'Todavía no se ha guardado. No se borró nada: reintente cuando tenga señal.';

export function falloDelEnvio(error: unknown): FalloDelEnvio {
  if (!(error instanceof ErrorApi)) return { tipo: 'reintentar', mensaje: SIN_GUARDAR };
  const { estado, codigo, message: mensaje } = error;
  if (estado === 0 || estado >= 500) return { tipo: 'reintentar', mensaje: SIN_GUARDAR };
  if (estado === 401) return { tipo: 'sesion', mensaje: 'Vuelva a entrar.' };
  if (PARA_COMPARAR.has(codigo)) return { tipo: 'comparar', mensaje };
  if (codigo === 'motivo_de_correccion_requerido') return { tipo: 'motivo', mensaje };
  return { tipo: 'corregir', mensaje };
}

/** «Vuelva a entrar. Lo último guardado en el borrador es de las 5:40 p. m.», con la hora real. */
export function avisoDeSesionVencida(guardadoEn: string | null): string {
  if (!guardadoEn) return 'Vuelva a entrar. Lo que escribió todavía no se había guardado.';
  const hora = new Date(guardadoEn).toLocaleTimeString('es-GT', { hour: 'numeric', minute: '2-digit' });
  const texto = `Vuelva a entrar. Lo último guardado en el borrador es de las ${hora}`;
  return texto.endsWith('.') ? texto : `${texto}.`;
}
