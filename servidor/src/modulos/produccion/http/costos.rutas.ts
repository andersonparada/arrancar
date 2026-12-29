import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ConsultarCostos } from '../aplicacion/casos-uso/costos/consultar-costos.js';
import type { DeshacerActualizacion } from '../aplicacion/casos-uso/costos/deshacer-actualizacion.js';
import type { PonerAlDiaLosCostos } from '../aplicacion/casos-uso/costos/poner-al-dia.js';

const etiquetas = ['Producción'];
const RUTA = '/produccion/costos';
const esquemaParams = z.strictObject({ actualizacionId: z.uuid() });
const esquemaMotivo = z.strictObject({ motivo: z.string().trim().min(1).max(300) });

export interface CasosDeUsoDeCostos {
  consultar: ConsultarCostos;
  ponerAlDia: PonerAlDiaLosCostos;
  deshacer: DeshacerActualizacion;
}

/** Sale del alcance de la sesión, nunca de la petición (H-12). */
const veTodasLasBodegas = (solicitud: Parameters<typeof contextoDe>[0]) =>
  contextoDe(solicitud).recursosAlcanceTotal?.includes('inventarios.bodegas') ?? false;

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const PERMISO_DE_ACTUALIZAR = 'produccion.costos.actualizar';

function rutasDeConsultaYPuesta(app: Aplicacion, { consultar, ponerAlDia }: CasosDeUsoDeCostos): void {
  app.get(RUTA, {
    schema: { tags: etiquetas },
    preHandler: proteger({ permiso: 'produccion.costos.ver' }),
    handler: (solicitud) =>
      consultar.ejecutar(operadorDe(solicitud), { veTodasLasBodegas: veTodasLasBodegas(solicitud) }),
  });
  app.post(`${RUTA}/poner-al-dia`, {
    schema: { tags: etiquetas },
    preHandler: proteger({ permiso: PERMISO_DE_ACTUALIZAR }),
    handler: (solicitud) =>
      ponerAlDia.ejecutar(operadorDe(solicitud), { veTodasLasBodegas: veTodasLasBodegas(solicitud) }),
  });
}

function rutaDeDeshacer(app: Aplicacion, deshacer: DeshacerActualizacion): void {
  app.post(`${RUTA}/actualizaciones/:actualizacionId/deshacer`, {
    schema: { tags: etiquetas, params: esquemaParams, body: esquemaMotivo },
    preHandler: proteger({ permiso: PERMISO_DE_ACTUALIZAR }),
    handler: async (solicitud, respuesta) => {
      const { actualizacionId } = solicitud.params;
      await deshacer.ejecutar(operadorDe(solicitud), {
        ...{ actualizacionId, motivo: solicitud.body.motivo },
        veTodasLasBodegas: veTodasLasBodegas(solicitud),
      });
      return respuesta.status(204).send();
    },
  });
}

export function rutasCostos(casos: CasosDeUsoDeCostos): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeConsultaYPuesta(app, casos);
    rutaDeDeshacer(app, casos.deshacer);
  };
}
