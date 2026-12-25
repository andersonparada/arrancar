/** Un enlace de los conceptos de Bancos; sin llave, rige para los que no tienen uno propio. */
export interface EnlaceDeConcepto {
  llave: string | null;
  pideTercero: boolean;
}

export interface EnlacesDeConceptos {
  /** Corre dentro de la transacción en curso. */
  listar(): Promise<EnlaceDeConcepto[]>;
}
