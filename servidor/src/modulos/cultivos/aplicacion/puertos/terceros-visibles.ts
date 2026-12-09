/** Terceros de la cuenta de la empresa activa; la seguridad por cuenta (RLS) oculta los de otras cuentas. */
export interface TercerosVisibles {
  existe(terceroId: string): Promise<boolean>;
}
