import {
  armarDescuentosYAnulaciones,
  armarDocumentosPorVentaAnulada,
  armarPedidosSinEntregar,
} from '../../dominio/reportes-de-ventas/anulaciones.js';
import { armarVentasDeControl } from '../../dominio/reportes-de-ventas/de-control.js';
import { armarVentasPorProducto, armarVentasSinDescarga } from '../../dominio/reportes-de-ventas/lineas.js';
import { armarVentasDelPeriodo } from '../../dominio/reportes-de-ventas/ventas.js';
import type { ConsultasDeVentasParaReportes, FiltroDeVentas } from '../puertos/puertos-de-reportes-de-ventas.js';
import type { DefinicionDeReporte, PedidoDeReporte } from './definicion-de-reporte.js';

const filtroDe = ({ solicitud: { cajaId, formaId, vendedorId }, rango }: PedidoDeReporte): FiltroDeVentas => ({
  ...rango,
  cajaId,
  formaId,
  vendedorId,
});

const delPeriodo = (ventas: ConsultasDeVentasParaReportes): DefinicionDeReporte[] => [
  {
    ruta: 'ventas-del-periodo',
    titulo: 'Ventas del período',
    periodo: 'rango',
    armar: async (pedido) =>
      armarVentasDelPeriodo({
        rango: pedido.rango,
        ventas: await ventas.ventasDelPeriodo(filtroDe(pedido)),
        clase: pedido.solicitud.clase ?? 'todas',
        verControl: pedido.puede('reportes-de-ventas.ver-control'),
      }),
  },
  {
    ruta: 'ventas-de-control',
    titulo: 'Ventas de control',
    periodo: 'rango',
    permiso: 'reportes-de-ventas.ver-control',
    armar: async (pedido) =>
      armarVentasDeControl(await ventas.ventasDeControl(filtroDe(pedido)), {
        hoy: pedido.hoy,
        estado: pedido.solicitud.estado,
      }),
  },
];

const porLineas = (ventas: ConsultasDeVentasParaReportes): DefinicionDeReporte[] => [
  {
    ruta: 'ventas-por-producto',
    titulo: 'Ventas por producto',
    periodo: 'rango',
    armar: async (pedido) =>
      armarVentasPorProducto(await ventas.lineasEntregadas(filtroDe(pedido)), pedido.puede('costos.ver')),
  },
  {
    ruta: 'ventas-sin-descarga',
    titulo: 'Ventas de bienes sin descarga',
    periodo: 'rango',
    armar: async (pedido) => armarVentasSinDescarga(await ventas.lineasSinDescarga(filtroDe(pedido))),
  },
  {
    ruta: 'descuentos-y-anulaciones',
    titulo: 'Descuentos y anulaciones',
    periodo: 'rango',
    armar: async (pedido) =>
      armarDescuentosYAnulaciones({
        lineas: await ventas.lineasVendidas(filtroDe(pedido)),
        ventasAnuladas: await ventas.ventasAnuladas(filtroDe(pedido)),
        verCostos: pedido.puede('costos.ver'),
      }),
  },
];

const pendientes = (ventas: ConsultasDeVentasParaReportes): DefinicionDeReporte[] => [
  {
    ruta: 'pedidos-sin-entregar',
    titulo: 'Pedidos sin entregar',
    periodo: 'al-dia',
    armar: async ({ solicitud, hoy }) => armarPedidosSinEntregar(await ventas.pedidosPendientes(solicitud.cajaId), hoy),
  },
  {
    ruta: 'documentos-por-venta-anulada',
    titulo: 'Documentos por venta anulada que se anularon',
    periodo: 'rango',
    armar: async ({ rango }) => armarDocumentosPorVentaAnulada(await ventas.documentosPorVentaAnulada(rango)),
  },
];

/** Los reportes de ventas (§15.1). */
export const reportesDeVentas = (ventas: ConsultasDeVentasParaReportes): DefinicionDeReporte[] => [
  ...delPeriodo(ventas),
  ...porLineas(ventas),
  ...pendientes(ventas),
];
