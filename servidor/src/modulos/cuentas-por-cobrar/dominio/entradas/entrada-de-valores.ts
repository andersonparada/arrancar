/** Lo que un proveedor devolvió en efectivo y vuelve a estar guardado (LC-DP-9). El dinero va en centavos. */
export interface EntradaDeValores {
  id: string;
  fecha: string;
  efectivoCentavos: number;
  pagoDeCompraId: string;
  motivo: string;
}
