import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { PotrerosControlador } from './potreros.controlador.js';
import { esquemaParamsPotrero, esquemaPotrero } from './potreros.esquemas-http.js';

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/potreros';
const EN_EXCEL = { ruta: RUTA, archivo: 'potreros', permisos: { exportar: 'ganaderia.potreros.exportar' } };

const conParcela = { tags: etiquetas, params: esquemaParamsPotrero };

/** No hay alta ni baja: el potrero nace con su parcela (Parcelas) y solo se edita lo ganadero. */
export function rutasPotreros(
  controlador: PotrerosControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    const ver = proteger({ permiso: 'ganaderia.potreros.ver' });

    app.get(RUTA, { schema: { tags: etiquetas }, preHandler: ver, handler: controlador.listar });
    app.get(`${RUTA}/:parcelaId`, { schema: conParcela, preHandler: ver, handler: controlador.obtener });
    app.put(`${RUTA}/:parcelaId`, {
      schema: { ...conParcela, body: esquemaPotrero },
      preHandler: proteger({ permiso: 'ganaderia.potreros.editar' }),
      handler: controlador.guardar,
    });
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
