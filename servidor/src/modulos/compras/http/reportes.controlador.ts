import type { FastifyReply, FastifyRequest } from 'fastify';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ClaveDeReporte } from '../aplicacion/dto/reporte.dto.js';
import type { ConsultarReporteDeCompras, PedidoDeReporte } from '../aplicacion/casos-uso/reportes/consultar-reporte.js';
import type { ExportarReporteDeCompras } from '../aplicacion/casos-uso/reportes/exportar-reporte.js';
import { VER_PRECIOS } from '../permisos.js';
import type { FiltroSolicitado, ParamsDelReporte } from './reportes.esquemas-http.js';

type Solicitud = FastifyRequest<{ Params: ParamsDelReporte; Querystring: FiltroSolicitado }>;

/** Lo que además pide cada reporte, por lo que muestra. */
const ADEMAS: Partial<Record<ClaveDeReporte, { permiso: string; mensaje: string }>> = {
  diferencias: {
    permiso: 'compras.facturas.ver',
    mensaje: 'Para este reporte también necesita ver las facturas de las órdenes.',
  },
  'sin-orden': {
    permiso: 'libro-de-compras.documentos.ver',
    mensaje: 'Para este reporte también necesita ver el Libro de compras.',
  },
};

function pedidoDe(solicitud: Solicitud): PedidoDeReporte {
  const { permisos } = contextoDe(solicitud);
  const { reporte } = solicitud.params;
  const otro = ADEMAS[reporte];
  if (otro && !permisos.has(otro.permiso)) throw new AccesoDenegado(otro.mensaje);
  const { cuales, desde = null, hasta = null } = solicitud.query;
  return { reporte, filtro: { cuales, desde, hasta }, conPrecios: permisos.has(VER_PRECIOS) };
}

export class ReportesControlador {
  constructor(
    private readonly casosDeUso: { consultar: ConsultarReporteDeCompras; exportar: ExportarReporteDeCompras },
  ) {}

  consultar = (solicitud: Solicitud) => this.casosDeUso.consultar.ejecutar(operadorDe(solicitud), pedidoDe(solicitud));

  exportar = async (solicitud: Solicitud, respuesta: FastifyReply) => {
    const excel = await this.casosDeUso.exportar.ejecutar(operadorDe(solicitud), pedidoDe(solicitud));
    return respuesta
      .header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .header('Content-Disposition', `attachment; filename="${solicitud.params.reporte}.xlsx"`)
      .header('Cache-Control', 'private, no-store')
      .send(excel);
  };
}
