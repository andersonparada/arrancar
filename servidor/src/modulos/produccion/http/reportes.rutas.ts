import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { DemasiadasSolicitudes } from '../../core/compartido/dominio/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import { CATALOGO_DE_REPORTES, type VistaDeReporte } from '../aplicacion/casos-uso/reportes/catalogo-de-reportes.js';
import type { ConsultarReporte, ExportarReporte } from '../aplicacion/casos-uso/reportes/generar-reporte.js';

const CONSULTAS_POR_MINUTO = 60;
const EXPORTACIONES_POR_MINUTO = 10;
const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Sin fechas, del primero de enero de este año a hoy. */
const esquemaConsulta = z.object({
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
  recetaId: z.uuid().optional(),
});

export class DemasiadosReportesDeProduccion extends DemasiadasSolicitudes {
  readonly codigo = 'demasiados_reportes_de_produccion';

  constructor() {
    super('Pidió demasiados reportes en poco tiempo. Espere un minuto e intente de nuevo.');
  }
}

const limitar = (app: FastifyInstance, clave: string, maximo: number) =>
  app.rateLimit({
    max: maximo,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `produccion-reporte-${clave}:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: () => new DemasiadosReportesDeProduccion(),
  });

function ventasDe({ modulosActivos, permisos }: ReturnType<typeof contextoDe>): VistaDeReporte['ventas'] {
  if (!modulosActivos.has('cuentas-por-cobrar')) return 'modulo_apagado';
  return permisos.has('cuentas-por-cobrar.reportes-de-ventas.ver') ? 'permitido' : 'sin_permiso';
}

/** Lo decide el servidor, con la sesión; nunca la petición. */
function vistaDe(solicitud: FastifyRequest): VistaDeReporte {
  const contexto = contextoDe(solicitud);
  const veTodo = (recurso: string) => contexto.recursosAlcanceTotal?.includes(recurso) ?? false;
  return {
    verCostos: contexto.permisos.has('produccion.costos.ver'),
    veTodasLasBodegas: veTodo('inventarios.bodegas'),
    veTodasLasCajas: veTodo('cuentas-por-cobrar.cajas'),
    ventas: ventasDe(contexto),
    modulos: contexto.modulosActivos,
  };
}

export interface CasosDeUsoDeReportes {
  consultar: ConsultarReporte;
  exportar: ExportarReporte;
}

type Solicitud = FastifyRequest<{ Querystring: z.infer<typeof esquemaConsulta> }>;

const pedidoDe = (clave: string, solicitud: Solicitud) => ({
  clave,
  ...solicitud.query,
  vista: vistaDe(solicitud),
});

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

function rutasDeUnReporte(app: Aplicacion, clave: string, casos: CasosDeUsoDeReportes & { topes: Topes }): void {
  const ver = proteger({ permiso: 'produccion.reportes.ver' });
  const ruta = `/produccion/reportes/${clave}`;
  const schema = { tags: ['Producción'], querystring: esquemaConsulta };
  app.get(ruta, {
    schema,
    preHandler: [ver, casos.topes.consultas].flat(),
    handler: async (solicitud, respuesta) => {
      const reporte = await casos.consultar.ejecutar(operadorDe(solicitud), pedidoDe(clave, solicitud));
      return respuesta.header('Cache-Control', 'private, no-store').send(reporte);
    },
  });
  app.get(`${ruta}/exportar`, {
    schema,
    preHandler: [proteger({ permiso: 'produccion.reportes.exportar' }), ver, casos.topes.exportaciones].flat(),
    handler: async (solicitud, respuesta) => {
      const archivo = await casos.exportar.ejecutar(operadorDe(solicitud), pedidoDe(clave, solicitud));
      respuesta.header('Content-Type', TIPO_EXCEL).header('Cache-Control', 'private, no-store');
      return respuesta
        .header('Content-Disposition', `attachment; filename="${archivo.nombre}"`)
        .send(archivo.contenido);
    },
  });
}

type Topes = Record<'consultas' | 'exportaciones', ReturnType<typeof limitar>>;

/** `/produccion/reportes/<clave>` y `…/exportar`; exportar pide también `.ver`. */
export const rutasDeReportes =
  (casos: CasosDeUsoDeReportes): FastifyPluginAsyncZod =>
  async (app) => {
    const topes = {
      consultas: limitar(app, 'consulta', CONSULTAS_POR_MINUTO),
      exportaciones: limitar(app, 'exportar', EXPORTACIONES_POR_MINUTO),
    };
    for (const { clave } of CATALOGO_DE_REPORTES) rutasDeUnReporte(app, clave, { ...casos, topes });
  };
