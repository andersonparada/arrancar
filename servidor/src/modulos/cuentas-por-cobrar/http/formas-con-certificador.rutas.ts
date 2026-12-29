import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { opcionObligatoria, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarFormaConCertificador } from '../aplicacion/casos-uso/formas-con-certificador/actualizar-forma-con-certificador.js';
import type { EliminarFormaConCertificador } from '../aplicacion/casos-uso/formas-con-certificador/eliminar-forma-con-certificador.js';
import type { CambiarEstadoDeFormaConCertificador } from '../aplicacion/casos-uso/formas-con-certificador/cambiar-estado-de-forma-con-certificador.js';
import type { CrearFormaConCertificador } from '../aplicacion/casos-uso/formas-con-certificador/crear-forma-con-certificador.js';
import type { ListarFormasConCertificador } from '../aplicacion/casos-uso/formas-con-certificador/listar-formas-con-certificador.js';
import { TIPOS_DE_FACTURA_CON_CERTIFICADOR } from '../dominio/forma-con-certificador.js';

export interface CasosDeUsoDeFormasConCertificador {
  listar: ListarFormasConCertificador;
  crear: CrearFormaConCertificador;
  cambiarEstado: CambiarEstadoDeFormaConCertificador;
  actualizar: ActualizarFormaConCertificador;
  eliminar: EliminarFormaConCertificador;
}

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/formas-con-certificador';

const esquemaFormaConCertificador = z.object({
  nombre: textoObligatorio(80),
  conexionId: z.uuid(),
  tipoDte: opcionObligatoria(TIPOS_DE_FACTURA_CON_CERTIFICADOR),
  localidadId: z.uuid(),
  admiteCredito: z.boolean().default(false),
  aplicaATodasLasCajas: z.boolean().default(true),
  aplicaATodosLosUsuarios: z.boolean().default(true),
  cajas: z.array(z.uuid()).max(200).default([]),
  usuarios: z.array(z.uuid()).max(500).default([]),
});

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];
const conForma = z.object({ formaId: z.uuid() });
const conPermiso = (accion: string) => proteger({ permiso: `cuentas-por-cobrar.formas.${accion}` });

function rutasDeAlta(app: Aplicacion, casos: CasosDeUsoDeFormasConCertificador): void {
  app.get(RUTA, {
    schema: { tags: etiquetas },
    preHandler: conPermiso('ver'),
    handler: (solicitud) => casos.listar.ejecutar(operadorDe(solicitud)),
  });
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaFormaConCertificador },
    preHandler: conPermiso('crear'),
    handler: async (solicitud, respuesta) => {
      const forma = await casos.crear.ejecutar(operadorDe(solicitud), solicitud.body);
      return respuesta.status(201).send(forma);
    },
  });
}

function rutasDeCambio(app: Aplicacion, casos: CasosDeUsoDeFormasConCertificador): void {
  app.put(`${RUTA}/:formaId`, {
    schema: { tags: etiquetas, params: conForma, body: esquemaFormaConCertificador },
    preHandler: conPermiso('editar'),
    handler: (solicitud) =>
      casos.actualizar.ejecutar(operadorDe(solicitud), { ...solicitud.params, datos: solicitud.body }),
  });
  app.delete(`${RUTA}/:formaId`, {
    schema: { tags: etiquetas, params: conForma },
    preHandler: conPermiso('eliminar'),
    handler: async (solicitud, respuesta) => {
      await casos.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.formaId);
      return respuesta.status(204).send();
    },
  });
  app.put(`${RUTA}/:formaId/estado`, {
    schema: { tags: etiquetas, params: conForma, body: z.object({ activa: z.boolean() }) },
    preHandler: conPermiso('editar'),
    handler: (solicitud) =>
      casos.cambiarEstado.ejecutar(operadorDe(solicitud), { ...solicitud.params, ...solicitud.body }),
  });
}

/** Usa los permisos de las formas de venta; sin Factura electrónica o Libro de ventas responde 404. */
export function rutasFormasConCertificador(casos: CasosDeUsoDeFormasConCertificador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeAlta(app, casos);
    rutasDeCambio(app, casos);
  };
}
