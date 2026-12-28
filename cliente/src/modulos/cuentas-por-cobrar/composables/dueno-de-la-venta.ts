import type { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { DuenoDeLaVenta } from './venta-pendiente';

/** Quién está vendiendo y en qué empresa, al momento de preguntarlo. */
export const duenoDe = (sesion: ReturnType<typeof usarSesion>) => (): DuenoDeLaVenta => ({
  usuarioId: sesion.usuario?.id,
  empresaId: sesion.empresa?.id,
});
