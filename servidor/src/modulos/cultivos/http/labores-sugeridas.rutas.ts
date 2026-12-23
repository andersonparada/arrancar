import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AgregarLaboresSugeridas } from '../aplicacion/casos-uso/tipos-de-labor/agregar-labores-sugeridas.js';
import type { ListarLaboresSugeridas } from '../aplicacion/casos-uso/tipos-de-labor/listar-labores-sugeridas.js';
import { esquemaLaboresSugeridas } from './labores-sugeridas.esquemas-http.js';

export interface CasosDeUsoDeLaboresSugeridas {
  listar: ListarLaboresSugeridas;
  agregar: AgregarLaboresSugeridas;
}

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/tipos-de-labor/sugeridas';

/** El botón «Agregar las labores de…» de cada cultivo; poner unidad a una existente pide además editar. */
export function rutasLaboresSugeridas({ listar, agregar }: CasosDeUsoDeLaboresSugeridas): FastifyPluginAsyncZod {
  return async (app) => {
    const crear = proteger({ permiso: 'cultivos.tipos-de-labor.crear' });

    app.get(RUTA, {
      schema: { tags: etiquetas },
      preHandler: crear,
      handler: (solicitud) => listar.ejecutar(operadorDe(solicitud)),
    });
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemaLaboresSugeridas },
      preHandler: crear,
      handler: (solicitud) =>
        agregar.ejecutar(operadorDe(solicitud), solicitud.body, {
          puedeEditar: contextoDe(solicitud).permisos.has('cultivos.tipos-de-labor.editar'),
        }),
    });
  };
}
