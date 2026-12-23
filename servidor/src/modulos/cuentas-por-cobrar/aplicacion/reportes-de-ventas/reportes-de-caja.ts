import {
  armarContinuidad,
  armarEfectivoEnTransito,
  armarMovimientos,
  armarRecibosAnulados,
} from '../../dominio/reportes-de-ventas/caja.js';
import { armarCierres, armarFaltantesYSobrantes } from '../../dominio/reportes-de-ventas/cierres.js';
import type { ConsultasDeCajaParaReportes } from '../puertos/puertos-de-reportes-de-ventas.js';
import type { DefinicionDeReporte, PedidoDeReporte } from './definicion-de-reporte.js';

const VER_POR_PERSONA = 'reportes-de-ventas.ver-faltantes-por-persona';

const cierresDe = (caja: ConsultasDeCajaParaReportes, { rango, solicitud }: PedidoDeReporte) =>
  caja.cierres({ ...rango, cajaId: solicitud.cajaId });

const deTurnos = (caja: ConsultasDeCajaParaReportes): DefinicionDeReporte[] => [
  {
    ruta: 'cierres-de-caja',
    titulo: 'Cierres de caja',
    periodo: 'rango',
    armar: async (pedido) => armarCierres(await cierresDe(caja, pedido), pedido.puede(VER_POR_PERSONA)),
  },
  {
    ruta: 'faltantes-y-sobrantes',
    titulo: 'Faltantes y sobrantes',
    periodo: 'rango',
    armar: async (pedido) => armarFaltantesYSobrantes(await cierresDe(caja, pedido), pedido.puede(VER_POR_PERSONA)),
  },
];

const deDinero = (caja: ConsultasDeCajaParaReportes): DefinicionDeReporte[] => [
  {
    ruta: 'movimientos-de-caja',
    titulo: 'Movimientos de caja',
    periodo: 'rango',
    armar: async ({ rango, solicitud: { cajaId, tipo } }) =>
      armarMovimientos(await caja.movimientos({ ...rango, cajaId, tipo })),
  },
  {
    ruta: 'efectivo-en-transito',
    titulo: 'Efectivo en tránsito',
    periodo: 'al-dia',
    armar: async ({ solicitud, hoy }) =>
      armarEfectivoEnTransito(await caja.movimientosEnTransito(solicitud.cajaId), hoy),
  },
  {
    ruta: 'recibos-anulados',
    titulo: 'Recibos anulados y abonos fuera de antigüedad',
    periodo: 'rango',
    armar: async ({ rango }) =>
      armarRecibosAnulados(await caja.cobrosAnulados(rango), await caja.abonosFueraDeOrden(rango)),
  },
  {
    ruta: 'continuidad-de-numeracion',
    titulo: 'Continuidad de la numeración de control',
    periodo: 'al-dia',
    siempreCompleto: true,
    armar: async ({ solicitud, hoy }) =>
      armarContinuidad(await caja.continuidad(solicitud.anio ?? Number(hoy.slice(0, 4)))),
  },
];

/** Los reportes de caja y de dinero (§15.1, §25.10). */
export const reportesDeCaja = (caja: ConsultasDeCajaParaReportes): DefinicionDeReporte[] => [
  ...deTurnos(caja),
  ...deDinero(caja),
];
