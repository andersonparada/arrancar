/** Lo que Bancos necesita saber de un cliente, proveedor u otro de la cuenta. */
export interface TerceroElegible {
  nombre: string;
  activo: boolean;
}

export interface TercerosDeLaCuenta {
  /** Nulo si no existe o es de otra cuenta suscriptora. Corre dentro de la transacción en curso. */
  buscar(terceroId: string): Promise<TerceroElegible | null>;
}
