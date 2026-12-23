/** Textos de la bandeja «Por cobrar sin cartera». */
export const VENTANA_SIN_CARTERA = {
  titulo: 'Por cobrar sin cartera',
  descripcion:
    'Lo que quedó fuera de la cartera mientras estaba apagada. Márquelo e ingréselo para cobrarlo y darle seguimiento.',
  ingresar: 'Ingresar a la cartera',
  invitacion: 'Marque los documentos que quiere ingresar a la cartera.',
  verEnElLibro: 'Abrir en Libro de ventas',
  irALaBandeja: 'Ver lo que está sin cartera',
  verEnElLibroDeVentas: 'Ver en Libro de ventas',
  pidaQueRevisen: 'Pida a quien lleva el Libro de ventas que las revise.',
} as const;

/** Mientras la cartera estuvo apagada el cliente pudo pagar: se dice antes de ingresar y al encenderla. */
export function avisoDePagosDuranteElApagado(conBancos: boolean): string {
  const base =
    'El saldo no descuenta lo que el cliente pagó mientras la cartera estuvo apagada. Si ya pagó, ingrese la factura ' +
    'y registre el cobro con la fecha en que pagó. Si usted ya le devolvió un saldo a favor, no lo ingrese.';
  if (!conBancos) return base;
  return (
    `${base} Si ese pago ya está en Bancos, no registre otro depósito: el dinero quedaría dos veces. Si ese mes no ` +
    'está conciliado, elimine esa nota en Bancos (o anúlela con su misma fecha) y registre el cobro con la misma ' +
    'fecha, cuenta y referencia. Si ya está conciliado, no ingrese todavía esa factura.'
  );
}
