import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { SolicitudesControlador } from './solicitudes.controlador.js';
import { esquemaSolicitud, type SolicitudSolicitada } from './solicitudes.esquemas-http.js';

const etiquetas = ['Bancos'];
const RUTA = '/bancos/solicitudes';

/** Solicitar usa el permiso de la acción que se pide aprobar: quien puede registrarla directo puede solicitarla. */
const PERMISO_POR_TIPO: Record<SolicitudSolicitada['tipo'], string> = {
  cheque: 'bancos.cheques.emitir',
  nota_de_debito: 'bancos.notas.crear',
  transferencia: 'bancos.transferencias.crear',
};

async function exigirElPermisoDelTipo(solicitud: FastifyRequest<{ Body: SolicitudSolicitada }>): Promise<void> {
  if (!contextoDe(solicitud).permisos.has(PERMISO_POR_TIPO[solicitud.body.tipo])) throw new AccesoDenegado();
}

export function rutasSolicitudes(controlador: SolicitudesControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaSolicitud },
      preHandler: [proteger({ modulo: 'bancos' }), exigirElPermisoDelTipo],
      handler: controlador.solicitar,
    });
  };
}
