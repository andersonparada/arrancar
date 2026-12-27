import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ConsultaDeVentas, EstadoDeVenta, VentaEnLista } from '../../servicios/tipos-de-lista-de-ventas';

export const VENTAS_POR_PAGINA = 50;
/** El máximo que admite el servidor al buscar por número o cliente. */
export const LARGO_DE_LA_BUSQUEDA = 100;

/** Lo que se escoge en la lista; el texto vacío es «todo». */
export interface FiltrosDeVentas {
  desde: string;
  hasta: string;
  numero: string;
  cliente: string;
  estado: EstadoDeVenta | '';
}

export const filtrosInicialesDeVentas = (): FiltrosDeVentas => ({
  desde: '',
  hasta: '',
  numero: '',
  cliente: '',
  estado: '',
});

export const hayFiltrosDeVentas = (filtros: FiltrosDeVentas): boolean =>
  Object.values(filtros).some((valor) => valor.trim() !== '');

/** Lo que se manda al servidor: nada de lo que quedó vacío. */
export function consultaDeVentas(filtros: FiltrosDeVentas, pagina: number): ConsultaDeVentas {
  const escogidos = Object.entries(filtros)
    .map(([clave, valor]) => [clave, valor.trim()])
    .filter(([, valor]) => valor !== '');
  return { ...Object.fromEntries(escogidos), pagina, limite: VENTAS_POR_PAGINA };
}

export const OPCIONES_DE_ESTADO_DE_VENTA = [
  { valor: '', texto: 'Todas' },
  { valor: 'vigente', texto: 'Vigentes' },
  { valor: 'anulada', texto: 'Anuladas' },
];

export const tituloDeLaVenta = ({ numero, conFactura }: Pick<VentaEnLista, 'numero' | 'conFactura'>): string =>
  `${conFactura ? 'Factura' : 'Venta'} ${numero}`;

/** Solo lo que tiene mercadería devuelta. */
const devueltoDe = ({ devuelto, neto }: VentaEnLista): DetalleDeRegistro[] =>
  Number(devuelto) > 0
    ? [
        { etiqueta: 'Devuelto', valor: formatearMonto(devuelto!) },
        { etiqueta: 'Queda', valor: formatearMonto(neto ?? '0') },
      ]
    : [];

export const detallesDeLaVenta = (venta: VentaEnLista): DetalleDeRegistro[] => [
  { etiqueta: 'Fecha', valor: formatearFecha(venta.fecha) },
  { etiqueta: 'Total', valor: formatearMonto(venta.total) },
  ...devueltoDe(venta),
  { etiqueta: 'Cliente', valor: venta.nombreDelCliente },
];

/** La marca de la tarjeta: solo lo que no es normal. */
export function marcaDeLaVenta({ estado, entrega }: Pick<VentaEnLista, 'estado' | 'entrega'>): string | undefined {
  if (estado === 'anulada') return 'Anulada';
  return entrega === 'pendiente' ? 'Por entregar' : undefined;
}
