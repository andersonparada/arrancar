export interface QuienesResuelven {
  /** Los usuarios activos de la empresa, sin soporte, que tienen el permiso. Se pregunta fuera de la transacción. */
  conElPermiso(empresaId: string, permiso: string): Promise<string[]>;
}
