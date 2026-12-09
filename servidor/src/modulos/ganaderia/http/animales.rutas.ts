import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { rutasDeIntercambio, type OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import type { AnimalesControlador } from './animales.controlador.js';
import {
  esquemaAltaDeAnimal,
  esquemaCambioDeIdentificacion,
  esquemaCambioDePropiedad,
  esquemaEdicionDeAnimal,
  esquemaFiltroDeAnimales,
  esquemaFierroDeAnimal,
  esquemaParamsAnimal,
  esquemaReclasificacion,
} from './animales.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ganadería'];
const RUTA = '/ganaderia/animales';
const EN_EXCEL = {
  ruta: RUTA,
  archivo: 'animales',
  permisos: {
    importar: 'ganaderia.animales.importar',
    exportar: 'ganaderia.animales.exportar',
  },
};

const conId = { tags: etiquetas, params: esquemaParamsAnimal };

/** Corregir y reetiquetar al animal son `.editar`. */
function rutasDeCorreccion(app: Aplicacion, controlador: AnimalesControlador) {
  const editar = proteger({ permiso: 'ganaderia.animales.editar' });

  app.put(`${RUTA}/:animalId`, {
    schema: { ...conId, body: esquemaEdicionDeAnimal },
    preHandler: editar,
    handler: controlador.actualizar,
  });
  app.post(`${RUTA}/:animalId/cambios-de-identificacion`, {
    schema: { ...conId, body: esquemaCambioDeIdentificacion },
    preHandler: editar,
    handler: controlador.cambiarIdentificacion,
  });
}

/** Reclasificar, ponerle fierro y cambiar su propiedad también son `.editar`. */
function rutasDeCambios(app: Aplicacion, controlador: AnimalesControlador) {
  const editar = proteger({ permiso: 'ganaderia.animales.editar' });

  app.post(`${RUTA}/:animalId/reclasificaciones`, {
    schema: { ...conId, body: esquemaReclasificacion },
    preHandler: editar,
    handler: controlador.reclasificar,
  });
  app.post(`${RUTA}/:animalId/fierros`, {
    schema: { ...conId, body: esquemaFierroDeAnimal },
    preHandler: editar,
    handler: controlador.registrarFierro,
  });
  app.post(`${RUTA}/:animalId/cambios-de-propiedad`, {
    schema: { ...conId, body: esquemaCambioDePropiedad },
    preHandler: editar,
    handler: controlador.cambiarPropiedad,
  });
}

function rutasDeAltaYBaja(app: Aplicacion, controlador: AnimalesControlador) {
  app.post(RUTA, {
    schema: { tags: etiquetas, body: esquemaAltaDeAnimal },
    preHandler: proteger({ permiso: 'ganaderia.animales.crear' }),
    handler: controlador.crear,
  });
  app.delete(`${RUTA}/:animalId`, {
    schema: conId,
    preHandler: proteger({ permiso: 'ganaderia.animales.eliminar' }),
    handler: controlador.eliminar,
  });
}

/** Las lecturas: la lista, los contadores por categoría, la ficha y la categoría que se propone. */
function rutasDeLectura(app: Aplicacion, controlador: AnimalesControlador) {
  const ver = proteger({ permiso: 'ganaderia.animales.ver' });
  const filtrada = { schema: { tags: etiquetas, querystring: esquemaFiltroDeAnimales }, preHandler: ver };

  app.get(RUTA, { ...filtrada, handler: controlador.listar });
  app.get(`${RUTA}/cabezas-por-categoria`, { ...filtrada, handler: controlador.cabezasPorCategoria });
  app.get(`${RUTA}/:animalId`, { schema: conId, preHandler: ver, handler: controlador.obtener });
  app.get(`${RUTA}/:animalId/categoria-propuesta`, {
    schema: conId,
    preHandler: ver,
    handler: controlador.categoriaPropuesta,
  });
}

export function rutasAnimales(
  controlador: AnimalesControlador,
  intercambio: OpcionesDeIntercambio['intercambio'],
): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLectura(app, controlador);
    rutasDeAltaYBaja(app, controlador);
    rutasDeCorreccion(app, controlador);
    rutasDeCambios(app, controlador);
    rutasDeIntercambio(app, { ...EN_EXCEL, intercambio });
  };
}
