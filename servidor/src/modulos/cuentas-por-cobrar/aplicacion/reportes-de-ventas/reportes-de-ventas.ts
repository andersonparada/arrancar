import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { armarDescuentosYAnulaciones, armarPedidosSinEntregar } from '../../dominio/reportes-de-ventas/anulaciones.js';
import { armarVentasDeControl } from '../../dominio/reportes-de-ventas/de-control.js';
import { armarVentasPorProducto, armarVentasSinDescarga } from '../../dominio/reportes-de-ventas/lineas.js';
import { armarDocumentosPorVentaAnulada } from '../../dominio/reportes-de-ventas/documentos-por-venta-anulada.js';
import { armarVentasDelPeriodo } from '../../dominio/reportes-de-ventas/ventas.js';
import type {
  ConsultasDeVentasParaReportes,
  FiltroDeLineas,
  FiltroDeVentas,
} from '../puertos/puertos-de-reportes-de-ventas.js';
import type { DefinicionDeReporte, PedidoDeReporte } from './definicion-de-reporte.js';

const VER_CONTROL = 'reportes-de-ventas.ver-control';

/** Las bodegas tienen su propio alcance: sin verlas todas, faltan documentos y «se registró otro» puede decir que no. */
const TODAS_LAS_BODEGAS = {
  modulo: 'inventarios',
  recurso: 'inventarios.bodegas',
  aviso:
    'PARCIAL: faltan los documentos de las bodegas que usted no ve, y «Se registró otro» puede decir «No» si está en una de ellas.',
};

/** El costo sale del kardex con la seguridad de bodegas: de la que no se ve, no hay margen ni se sabe si hubo pérdida. */
const COSTO_DE_TODAS_LAS_BODEGAS = {
  modulo: 'inventarios',
  recurso: 'inventarios.bodegas',
  soloCon: 'costos.ver',
  aviso:
    'PARCIAL: falta el costo de lo que salió de las bodegas que usted no ve: esas líneas quedan sin margen y no se comparan en «Vendido bajo el costo».',
};

type FiltroConTasa = (pedido: PedidoDeReporte) => Promise<FiltroDeLineas>;

const filtroDe = ({ solicitud: { cajaId, formaId, vendedorId }, rango }: PedidoDeReporte): FiltroDeVentas => ({
  ...rango,
  cajaId,
  formaId,
  vendedorId,
});

/** El total excluido se calcula contra lo mismo sin filtros de caja, forma ni vendedor. */
const sinFiltrar = async (ventas: ConsultasDeVentasParaReportes, { solicitud, rango }: PedidoDeReporte) => {
  const { cajaId, formaId, vendedorId } = solicitud;
  if (!cajaId && !formaId && !vendedorId) return undefined;
  return { ventas: await ventas.ventasDelPeriodo(rango), devoluciones: await ventas.devolucionesDelPeriodo(rango) };
};

const ventasDelPeriodo = (ventas: ConsultasDeVentasParaReportes): DefinicionDeReporte => ({
  ruta: 'ventas-del-periodo',
  titulo: 'Ventas del período',
  periodo: 'rango',
  armar: async (pedido) =>
    armarVentasDelPeriodo({
      rango: pedido.rango,
      ventas: await ventas.ventasDelPeriodo(filtroDe(pedido)),
      devoluciones: await ventas.devolucionesDelPeriodo(filtroDe(pedido)),
      sinFiltrar: await sinFiltrar(ventas, pedido),
      clase: pedido.solicitud.clase ?? 'todas',
      verControl: pedido.puede(VER_CONTROL),
    }),
});

const deControl = (ventas: ConsultasDeVentasParaReportes): DefinicionDeReporte => ({
  ruta: 'ventas-de-control',
  titulo: 'Ventas de control',
  periodo: 'rango',
  permiso: VER_CONTROL,
  armar: async (pedido) =>
    armarVentasDeControl(await ventas.ventasDeControl(filtroDe(pedido)), {
      hoy: pedido.hoy,
      estado: pedido.solicitud.estado,
    }),
});

const descuentosYAnulaciones = (
  ventas: ConsultasDeVentasParaReportes,
  deLineas: FiltroConTasa,
): DefinicionDeReporte => ({
  ruta: 'descuentos-y-anulaciones',
  titulo: 'Descuentos y anulaciones',
  periodo: 'rango',
  otroAlcance: COSTO_DE_TODAS_LAS_BODEGAS,
  armar: async (pedido) =>
    armarDescuentosYAnulaciones({
      lineas: await ventas.lineasVendidas(await deLineas(pedido)),
      ventasAnuladas: await ventas.ventasAnuladas(filtroDe(pedido)),
      devoluciones: await ventas.devolucionesDelPeriodo(filtroDe(pedido)),
      vencidos: (await pedido.estaEncendido('inventarios')) ? await ventas.vencidosAutorizados(filtroDe(pedido)) : null,
      verCostos: pedido.puede('costos.ver'),
      verControl: pedido.puede(VER_CONTROL),
    }),
});

const porLineas = (ventas: ConsultasDeVentasParaReportes, deLineas: FiltroConTasa): DefinicionDeReporte[] => [
  {
    ruta: 'ventas-por-producto',
    titulo: 'Ventas por producto',
    periodo: 'rango',
    otroAlcance: COSTO_DE_TODAS_LAS_BODEGAS,
    armar: async (pedido) =>
      armarVentasPorProducto(await ventas.lineasEntregadas(await deLineas(pedido)), pedido.puede('costos.ver')),
  },
  {
    ruta: 'ventas-sin-descarga',
    titulo: 'Ventas de bienes sin descarga',
    periodo: 'rango',
    armar: async (pedido) =>
      armarVentasSinDescarga(await ventas.lineasSinDescarga(await deLineas(pedido)), pedido.puede(VER_CONTROL)),
  },
  descuentosYAnulaciones(ventas, deLineas),
];

const pendientes = (ventas: ConsultasDeVentasParaReportes): DefinicionDeReporte[] => [
  {
    ruta: 'pedidos-sin-entregar',
    titulo: 'Pedidos sin entregar',
    periodo: 'al-dia',
    armar: async ({ solicitud, hoy, puede }) =>
      armarPedidosSinEntregar(await ventas.pedidosPendientes(solicitud.cajaId), {
        hoy,
        verControl: puede(VER_CONTROL),
      }),
  },
  {
    ruta: 'documentos-por-venta-anulada',
    titulo: 'Documentos por venta anulada que se anularon',
    periodo: 'rango',
    otroAlcance: TODAS_LAS_BODEGAS,
    armar: async ({ rango }) => armarDocumentosPorVentaAnulada(await ventas.documentosPorVentaAnulada(rango)),
  },
];

/** Los reportes de ventas (§15.1); `tasaDeIva` es la de ley, con la que se quita el IVA a las líneas gravadas. */
export function reportesDeVentas(
  ventas: ConsultasDeVentasParaReportes,
  tasaDeIva: (operador: Operador) => Promise<string>,
): DefinicionDeReporte[] {
  const deLineas: FiltroConTasa = async (pedido) => ({
    ...filtroDe(pedido),
    tasaDeIva: await tasaDeIva(pedido.operador),
  });
  return [ventasDelPeriodo(ventas), deControl(ventas), ...porLineas(ventas, deLineas), ...pendientes(ventas)];
}
