import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../compartido/http/guardias.js';
import type { UsuariosControlador } from './usuarios.controlador.js';
import {
  esquemaAsignaciones,
  esquemaCambioContrasena,
  esquemaCambioDeMiContrasena,
  esquemaCambioUsuario,
  esquemaNuevoUsuario,
  esquemaParamsUsuario,
  esquemaSugerenciaUsuario,
} from './usuarios.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const tags = ['Usuarios'];

function rutasDeAlta(app: Aplicacion, usuarios: UsuariosControlador): void {
  const crear = proteger({ permiso: 'usuarios.crear' });
  app.get('/usuarios/sugerencia', {
    schema: { tags, querystring: esquemaSugerenciaUsuario },
    preHandler: crear,
    handler: usuarios.sugerirNombre,
  });
  app.post('/usuarios', {
    schema: { tags, body: esquemaNuevoUsuario },
    preHandler: crear,
    handler: usuarios.crear,
  });
}

function rutasDeCambio(app: Aplicacion, usuarios: UsuariosControlador): void {
  const editar = proteger({ permiso: 'usuarios.editar' });
  app.patch('/usuarios/:usuarioId', {
    schema: { tags, params: esquemaParamsUsuario, body: esquemaCambioUsuario },
    preHandler: editar,
    handler: usuarios.actualizar,
  });
  app.put('/usuarios/:usuarioId/contrasena', {
    schema: { tags, params: esquemaParamsUsuario, body: esquemaCambioContrasena },
    preHandler: editar,
    handler: usuarios.cambiarContrasena,
  });
  // Sin permiso: cambiar la propia contraseña no depende de los roles (pide la actual).
  app.put('/sesion/contrasena', {
    schema: { tags, body: esquemaCambioDeMiContrasena },
    preHandler: proteger({ conContrasenaPendiente: true }),
    handler: usuarios.cambiarMiContrasena,
  });
}

function rutasDePermisos(app: Aplicacion, usuarios: UsuariosControlador): void {
  app.get('/usuarios/:usuarioId/permisos', {
    schema: { tags, params: esquemaParamsUsuario },
    preHandler: proteger({ permiso: 'usuarios.ver' }),
    handler: usuarios.permisos,
  });
  app.put('/usuarios/:usuarioId/permisos', {
    schema: { tags, params: esquemaParamsUsuario, body: esquemaAsignaciones },
    preHandler: proteger({ permiso: 'usuarios.asignar-permisos' }),
    handler: usuarios.asignarPermisos,
  });
}

export function rutasUsuarios(usuarios: UsuariosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/usuarios', {
      schema: { tags },
      preHandler: proteger({ permiso: 'usuarios.ver' }),
      handler: usuarios.listar,
    });
    rutasDeAlta(app, usuarios);
    rutasDeCambio(app, usuarios);
    rutasDePermisos(app, usuarios);
  };
}
