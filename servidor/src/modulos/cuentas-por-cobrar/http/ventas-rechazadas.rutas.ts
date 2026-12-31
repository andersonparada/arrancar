import type { FastifyReply, FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { limitarSubidas } from '../../core/archivos/http/limite-de-subidas.js';
import { enviarDocumento } from '../../core/compartido/http/enviar-documento.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AbrirConstanciaDelCierre } from '../aplicacion/casos-uso/ventas/abrir-constancia-del-cierre.js';
import type { CerrarSinFactura } from '../aplicacion/casos-uso/ventas/cerrar-sin-factura.js';
import type { RegistrarSustitutaExterna } from '../aplicacion/casos-uso/ventas/registrar-sustituta-externa.js';
import {
  esquemaCierreSinFactura,
  esquemaSustitutaExterna,
  type CierreSinFacturaSolicitado,
  type SustitutaExternaSolicitada,
} from './ventas-rechazadas.esquemas-http.js';
import { esquemaParamsVenta, type ParamsVenta } from './ventas.esquemas-http.js';

export interface CasosDeRechazada {
  registrarSustitutaExterna: RegistrarSustitutaExterna;
  cerrarSinFactura: CerrarSinFactura;
  constanciaDelCierre: AbrirConstanciaDelCierre;
}

/** La constancia viaja en base64 dentro del cuerpo. */
const LIMITE_CON_CONSTANCIA = 8 * 1024 * 1024;

const etiquetas = ['Ventas y cobros'];
const RUTA = '/cuentas-por-cobrar/ventas/:ventaId';
const permiso = (accion: string) => proteger({ permiso: `cuentas-por-cobrar.ventas.${accion}` });

type DeVenta<Cuerpo> = FastifyRequest<{ Params: ParamsVenta; Body: Cuerpo }>;

function cierre(app: Parameters<FastifyPluginAsyncZod>[0], casos: CasosDeRechazada): void {
  app.post(`${RUTA}/cerrar-sin-factura`, {
    schema: { tags: etiquetas, params: esquemaParamsVenta, body: esquemaCierreSinFactura },
    bodyLimit: LIMITE_CON_CONSTANCIA,
    preHandler: [permiso('cerrar-sin-factura'), limitarSubidas(app)],
    handler: async (solicitud: DeVenta<CierreSinFacturaSolicitado>) => {
      const { constancia, nombre, motivo, autorizacionId } = solicitud.body;
      return casos.cerrarSinFactura.ejecutar(operadorDe(solicitud), {
        ...{ ventaId: solicitud.params.ventaId, motivo, autorizacionId: autorizacionId ?? null },
        constancia: { contenido: Buffer.from(constancia, 'base64'), nombre: nombre ?? null },
      });
    },
  });
  app.get(`${RUTA}/constancia-del-cierre`, {
    schema: { tags: etiquetas, params: esquemaParamsVenta },
    preHandler: permiso('cerrar-sin-factura'),
    handler: async (solicitud: FastifyRequest<{ Params: ParamsVenta }>, respuesta: FastifyReply) =>
      enviarDocumento(
        respuesta,
        await casos.constanciaDelCierre.ejecutar(operadorDe(solicitud), solicitud.params.ventaId),
      ),
  });
}

/** La sustituta hecha por fuera y el cierre con motivo de la factura que la SAT rechazó (FEL-C18A). */
export function rutasDeRechazadas(casos: CasosDeRechazada): FastifyPluginAsyncZod {
  return async (app) => {
    app.post(`${RUTA}/sustituta-externa`, {
      schema: { tags: etiquetas, params: esquemaParamsVenta, body: esquemaSustitutaExterna },
      preHandler: permiso('corregir-factura'),
      handler: async (solicitud: DeVenta<SustitutaExternaSolicitada>) =>
        casos.registrarSustitutaExterna.ejecutar(operadorDe(solicitud), {
          ...solicitud.body,
          ventaId: solicitud.params.ventaId,
        }),
    });
    cierre(app, casos);
  };
}
