import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { opcionObligatoria, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CambiarEstadoDeFormaConCertificador } from '../aplicacion/casos-uso/formas-con-certificador/cambiar-estado-de-forma-con-certificador.js';
import type { CrearFormaConCertificador } from '../aplicacion/casos-uso/formas-con-certificador/crear-forma-con-certificador.js';
import type { ListarFormasConCertificador } from '../aplicacion/casos-uso/formas-con-certificador/listar-formas-con-certificador.js';
import { TIPOS_DE_FACTURA_CON_CERTIFICADOR } from '../dominio/forma-con-certificador.js';

export interface CasosDeUsoDeFormasConCertificador {
  listar: ListarFormasConCertificador;
  crear: CrearFormaConCertificador;
  cambiarEstado: CambiarEstadoDeFormaConCertificador;
}

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/formas-con-certificador';

const esquemaFormaConCertificador = z.object({
  nombre: textoObligatorio(80),
  conexionId: z.uuid(),
  tipoDte: opcionObligatoria(TIPOS_DE_FACTURA_CON_CERTIFICADOR),
  localidadId: z.uuid(),
  admiteCredito: z.boolean().default(false),
});

/** Usa los permisos de las formas de venta; sin Factura electrónica o Libro de ventas responde 404. */
export function rutasFormasConCertificador(casos: CasosDeUsoDeFormasConCertificador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: { tags: etiquetas },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.formas.ver' }),
      handler: (solicitud) => casos.listar.ejecutar(operadorDe(solicitud)),
    });
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaFormaConCertificador },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.formas.crear' }),
      handler: async (solicitud, respuesta) => {
        const forma = await casos.crear.ejecutar(operadorDe(solicitud), solicitud.body);
        return respuesta.status(201).send(forma);
      },
    });
    app.put(`${RUTA}/:formaId/estado`, {
      schema: { tags: etiquetas, params: z.object({ formaId: z.uuid() }), body: z.object({ activa: z.boolean() }) },
      preHandler: proteger({ permiso: 'cuentas-por-cobrar.formas.editar' }),
      handler: (solicitud) =>
        casos.cambiarEstado.ejecutar(operadorDe(solicitud), { ...solicitud.params, ...solicitud.body }),
    });
  };
}
