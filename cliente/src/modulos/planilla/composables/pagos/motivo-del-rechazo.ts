import { ErrorApi } from '@/modulos/core/servicios/cliente-http';

/** El mensaje con que el servidor rechazó; los errores de validación ya van cada uno en su campo. */
export const motivoDelRechazo = (error: unknown): string | null =>
  error instanceof ErrorApi && error.erroresCampos.length === 0 ? error.message : null;
