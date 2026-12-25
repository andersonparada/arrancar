/**
 * De dónde salió la contraseña de un usuario, según la auditoría de sus cambios. Quien hace de segunda persona con una
 * que le puso otra no prueba que sea él (§24.10-Z.2 de `diseno-ventas-y-caja.md`).
 */
export type OrigenDeLaContrasena =
  /** La cambió él. */
  | 'propia'
  /** La que le puso quien lo creó: no bloquea, pero se señala. */
  | 'inicial'
  /** Otra persona se la cambió después de creado. */
  | 'puesta_por_otro'
  /** No hay registro del cambio. */
  | 'no_consta';

export interface OrigenesDeContrasena {
  /** Con `alMomento`, como estaba entonces. */
  origenDe(usuarioId: string, alMomento?: string | null): Promise<OrigenDeLaContrasena>;
}
