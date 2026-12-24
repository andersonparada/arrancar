import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../compartido/http/guardias.js';
import type { DuenosControlador } from './duenos.controlador.js';
import {
  esquemaNombramiento,
  esquemaParamsDeCuenta,
  esquemaParamsDeDueno,
  esquemaParamsDeEmpresa,
  esquemaRetiro,
} from './duenos.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const tags = ['Plataforma'];
const DE_LA_EMPRESA = '/plataforma/cuentas/:cuentaId/empresas/:empresaId/duenos';

function rutasDeSoporte(app: Aplicacion, duenos: DuenosControlador): void {
  const soloSoporte = proteger({ soloSuperacceso: true });
  app.get('/plataforma/cuentas/:cuentaId/empresas', {
    schema: { tags, params: esquemaParamsDeCuenta },
    preHandler: soloSoporte,
    handler: duenos.empresas,
  });
  app.get(DE_LA_EMPRESA, {
    schema: { tags, params: esquemaParamsDeEmpresa },
    preHandler: soloSoporte,
    handler: duenos.listar,
  });
  app.post(DE_LA_EMPRESA, {
    schema: { tags, params: esquemaParamsDeEmpresa, body: esquemaNombramiento },
    preHandler: soloSoporte,
    handler: duenos.nombrar,
  });
  app.post(`${DE_LA_EMPRESA}/:duenoId/retiro`, {
    schema: { tags, params: esquemaParamsDeDueno, body: esquemaRetiro },
    preHandler: soloSoporte,
    handler: duenos.retirar,
  });
}

/** Los dueños los administra soporte; la empresa solo los ve. */
export function rutasDuenos(duenos: DuenosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeSoporte(app, duenos);
    app.get('/duenos-de-la-empresa', {
      schema: { tags: ['Usuarios'] },
      preHandler: proteger({ permiso: 'usuarios.ver' }),
      handler: duenos.deLaEmpresa,
    });
  };
}
