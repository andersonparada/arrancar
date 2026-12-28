import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { proteger } from '../../compartido/http/guardias.js';
import type { ConsultarServidorParaLaEmpresa } from '../aplicacion/casos-uso/consultar-servidor-para-la-empresa.js';
import type { ConsultarServidorParaSoporte } from '../aplicacion/casos-uso/consultar-servidor-para-soporte.js';

export interface CasosDeUsoDeVigilancia {
  paraSoporte: ConsultarServidorParaSoporte;
  paraLaEmpresa: ConsultarServidorParaLaEmpresa;
}

const tags = ['Avisos del servidor'];
const querystring = z.object({ hora: z.iso.datetime().optional() });

const horaDe = (hora: string | undefined) => (hora ? new Date(hora) : null);

/** Los ven los mismos que el aviso de respaldos: soporte sin elegir empresa y, en la empresa, quien tenga su permiso. */
export function rutasVigilancia({ paraSoporte, paraLaEmpresa }: CasosDeUsoDeVigilancia): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/plataforma/avisos-del-servidor', {
      schema: { tags, querystring },
      preHandler: proteger({ soloSuperacceso: true }),
      handler: (solicitud) => paraSoporte.ejecutar(horaDe(solicitud.query.hora)),
    });
    app.get('/avisos-del-servidor', {
      schema: { tags, querystring },
      preHandler: proteger({ permiso: 'respaldos.ver' }),
      handler: (solicitud) => paraLaEmpresa.ejecutar(horaDe(solicitud.query.hora)),
    });
  };
}
