import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { AccesosACajasControlador } from './accesos-a-cajas.controlador.js';
import { esquemaAccesosDeUsuario, esquemaParamsUsuarioDeAccesos } from './accesos-a-cajas.esquemas-http.js';
import { esquemaParamsCaja } from './cajas.esquemas-http.js';

const RUTA = '/cuentas-por-cobrar/cajas';
const etiquetas = ['Ventas y cobros'];
const conUsuario = { tags: etiquetas, params: esquemaParamsUsuarioDeAccesos };

/** La ventana de accesos: todas las rutas exigen `cuentas-por-cobrar.cajas.asignar`. */
export function rutasAccesosACajas(controlador: AccesosACajasControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const asignar = proteger({ permiso: 'cuentas-por-cobrar.cajas.asignar' });
    const sinParametros = { schema: { tags: etiquetas }, preHandler: asignar };

    app.get(`${RUTA}/accesos/cajas`, { ...sinParametros, handler: controlador.listarCajas });
    app.get(`${RUTA}/accesos/usuarios`, { ...sinParametros, handler: controlador.listarUsuarios });
    app.get(`${RUTA}/accesos/:usuarioId`, {
      schema: conUsuario,
      preHandler: asignar,
      handler: controlador.obtenerAccesos,
    });
    app.put(`${RUTA}/accesos/:usuarioId`, {
      schema: { ...conUsuario, body: esquemaAccesosDeUsuario },
      preHandler: asignar,
      handler: controlador.reemplazarAccesos,
    });
    app.get(`${RUTA}/:cajaId/usuarios`, {
      schema: { tags: etiquetas, params: esquemaParamsCaja },
      preHandler: asignar,
      handler: controlador.usuariosDeCaja,
    });
  };
}
