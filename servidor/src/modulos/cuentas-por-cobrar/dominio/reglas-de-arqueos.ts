/** Quien lo tiene ve lo esperado y las diferencias aunque el arqueo sea ciego (§5.3, S-18). */
export const PERMISO_DE_VER_ESPERADO = 'cuentas-por-cobrar.arqueos.ver-esperado';

export type ModoDeArqueoCiego = 'segun_usuarios' | 'siempre' | 'nunca';

/**
 * Si el arqueo no muestra lo esperado al contar (VJ-P16): siempre o nunca según la empresa; con `segun_usuarios`, cuando
 * más de una persona tiene acceso a la caja, para que nadie cuadre el conteo mirando lo que debería dar.
 */
export function esArqueoCiego(modo: ModoDeArqueoCiego, usuariosConAcceso: number): boolean {
  if (modo === 'siempre') return true;
  if (modo === 'nunca') return false;
  return usuariosConAcceso > 1;
}
