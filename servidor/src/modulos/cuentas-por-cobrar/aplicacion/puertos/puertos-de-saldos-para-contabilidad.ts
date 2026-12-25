export interface TercerosDeClientes {
  /** El tercero de cada cliente: el auxiliar de la línea de la apertura. */
  de(clienteIds: readonly string[]): Promise<Map<string, string>>;
}
