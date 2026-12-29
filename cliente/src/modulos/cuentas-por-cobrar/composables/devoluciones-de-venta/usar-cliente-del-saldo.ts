import { apiMostrador } from '../../servicios/mostrador.api';
import { usarBusquedaDeCliente } from '../pagos-en-caja/usar-datos-del-pago';

/** La búsqueda de la ficha a cuyo nombre queda el saldo de una venta sin cliente. */
export const usarClienteDelSaldo = () => usarBusquedaDeCliente((texto) => apiMostrador.buscarClientes(texto));

export type BusquedaDelClienteDelSaldo = ReturnType<typeof usarClienteDelSaldo>;
