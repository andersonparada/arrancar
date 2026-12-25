import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../compartido/http/guardias.js';
import type { ConsultarRespaldoParaLaEmpresa } from '../aplicacion/casos-uso/consultar-respaldo-para-la-empresa.js';
import type { ConsultarRespaldoParaSoporte } from '../aplicacion/casos-uso/consultar-respaldo-para-soporte.js';

export interface CasosDeUsoDeRespaldos {
  paraSoporte: ConsultarRespaldoParaSoporte;
  paraLaEmpresa: ConsultarRespaldoParaLaEmpresa;
}

const tags = ['Respaldos'];

/** Soporte ve el detalle sin elegir empresa; en la empresa, quien tenga el permiso ve solo si están al día. */
export function rutasRespaldos({ paraSoporte, paraLaEmpresa }: CasosDeUsoDeRespaldos): FastifyPluginAsyncZod {
  return async (app) => {
    app.get('/plataforma/respaldo', {
      schema: { tags },
      preHandler: proteger({ soloSuperacceso: true }),
      handler: () => paraSoporte.ejecutar(),
    });
    app.get('/respaldo', {
      schema: { tags },
      preHandler: proteger({ permiso: 'respaldos.ver' }),
      handler: () => paraLaEmpresa.ejecutar(),
    });
  };
}
