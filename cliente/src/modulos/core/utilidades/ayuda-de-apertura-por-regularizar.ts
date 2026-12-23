/** Una ayuda en lista, para leerla en el teléfono: una entrada y un punto por caso. */
export interface AyudaEnLista {
  entrada: string;
  puntos: { caso: string; que: string }[];
}

/**
 * Cómo salda el contador «Apertura por regularizar» (`diseno-inventarios.md`, respuesta del 2026-12-23: INV-5d). Se
 * escribe una sola vez: la muestran Inventarios y la pantalla de enlaces de Contabilidad.
 */
export const AYUDA_DE_APERTURA_POR_REGULARIZAR: AyudaEnLista = {
  entrada:
    'Queda en «Apertura por regularizar» hasta que su contador lo salde. La cuenta depende de lo que traía el balance inicial:',
  puntos: [
    { caso: 'La mercadería y una provisión', que: 'contra la provisión.' },
    {
      caso: 'La mercadería, sin deuda ni provisión',
      que: 'contra «Ajustes de ejercicios anteriores», o contra el costo de ventas si la compra es de este ejercicio.',
    },
    { caso: 'Ni la mercadería', que: 'contra la puente de apertura.' },
    {
      caso: 'La mercadería y también la deuda',
      que: 'corrija la deuda en Cuentas por pagar, no con una partida manual contra Proveedores. Con la carga inicial abierta, corrija el saldo inicial del proveedor; si ya se cerró, use la forma de pago «Cuenta de apertura».',
    },
    {
      caso: 'Toda la factura, con su IVA, ya estaba en el libro de compras anterior',
      que: 'no la descarte; quítela del Libro de compras.',
    },
  ],
};
