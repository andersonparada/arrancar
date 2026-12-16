import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import {
  PERMISO_EDITAR_PROTECCION,
  PERMISO_VER_PROTECCION,
} from '../aplicacion/casos-uso/proteccion-de-maternidad/dependencias-de-proteccion.js';
import type { ProteccionDeMaternidadControlador } from './proteccion-de-maternidad.controlador.js';
import {
  esquemaAnulacionDeProteccion,
  esquemaAutorizacion,
  esquemaCierreDeProteccion,
  esquemaCorreccionDeProteccion,
  esquemaParamsDeLaSeccion,
  esquemaParamsDeProteccion,
  esquemaProteccionNueva,
} from './proteccion-de-maternidad.esquemas-http.js';

const etiquetas = ['Planilla'];
const SECCION = '/planilla/trabajadores/:trabajadorId/embarazo-y-lactancia';
const conPersona = { tags: etiquetas, params: esquemaParamsDeLaSeccion };
const conRegistro = { tags: etiquetas, params: esquemaParamsDeProteccion };

/** Editar exige también poder ver: nadie cambia lo que no puede leer. */
async function exigirVer(solicitud: Parameters<typeof contextoDe>[0]): Promise<void> {
  if (!contextoDe(solicitud).permisos.has(PERMISO_VER_PROTECCION)) {
    throw new AccesoDenegado('Para cambiar esta sección necesita también el permiso de verla.');
  }
}

const paraEditar = () => [proteger({ permiso: PERMISO_EDITAR_PROTECCION }), exigirVer];

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** Leer la sección y registrar un aviso. */
function rutasDeLaSeccion(app: Aplicacion, controlador: ProteccionDeMaternidadControlador) {
  app.get(SECCION, {
    schema: conPersona,
    preHandler: proteger({ permiso: PERMISO_VER_PROTECCION }),
    handler: controlador.obtener,
  });
  app.post(SECCION, {
    schema: { ...conPersona, body: esquemaProteccionNueva },
    preHandler: paraEditar(),
    handler: controlador.registrar,
  });
}

/** Corregir, cerrar, autorizar y anular un registro. */
function rutasDeUnRegistro(app: Aplicacion, controlador: ProteccionDeMaternidadControlador) {
  const ruta = `${SECCION}/:proteccionId`;
  const preHandler = paraEditar();
  app.put(ruta, {
    schema: { ...conRegistro, body: esquemaCorreccionDeProteccion },
    preHandler,
    handler: controlador.corregir,
  });
  app.post(`${ruta}/cerrar`, {
    schema: { ...conRegistro, body: esquemaCierreDeProteccion },
    preHandler,
    handler: controlador.cerrar,
  });
  app.post(`${ruta}/autorizar`, {
    schema: { ...conRegistro, body: esquemaAutorizacion },
    preHandler,
    handler: controlador.autorizar,
  });
  app.post(`${ruta}/anular`, {
    schema: { ...conRegistro, body: esquemaAnulacionDeProteccion },
    preHandler,
    handler: controlador.anular,
  });
}

/**
 * La sección «Embarazo y lactancia» de la ficha: una ruta aparte, con permiso propio, que nunca se guarda en memoria
 * (`Cache-Control: private, no-store`). Es un dato de salud: ninguna otra ruta de Planilla lo devuelve.
 */
export function rutasDeProteccionDeMaternidad(controlador: ProteccionDeMaternidadControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.addHook('onSend', async (_solicitud, respuesta) => {
      respuesta.header('Cache-Control', 'private, no-store');
    });
    rutasDeLaSeccion(app, controlador);
    rutasDeUnRegistro(app, controlador);
  };
}
