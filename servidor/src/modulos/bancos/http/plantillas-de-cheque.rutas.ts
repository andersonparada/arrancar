import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { PlantillasDeChequeControlador } from './plantillas-de-cheque.controlador.js';
import {
  esquemaMotivoDePlantilla,
  esquemaParamsDeBase,
  esquemaParamsDeVersion,
  esquemaPlantillaNueva,
  esquemaVersionNueva,
  LIMITE_DEL_CUERPO_DE_PLANTILLA,
} from './plantillas-de-cheque.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const tags = ['Bancos'];
const RUTA = '/bancos/plantillas-de-cheque';
/** Tarea de la instalación: solo soporte y sin empresa activa (`diseno-impresion-de-cheques.md` §13.3, S-4, P-13.13). */
const soloSoporte = proteger({ soloSuperacceso: true });
const deBase = { tags, params: esquemaParamsDeBase };
const deVersion = { tags, params: esquemaParamsDeVersion };

function rutasDeLectura(app: Aplicacion, controlador: PlantillasDeChequeControlador) {
  app.get(RUTA, { schema: { tags }, preHandler: soloSoporte, handler: controlador.listar });
  app.get(`${RUTA}/:clave/versiones`, { schema: deBase, preHandler: soloSoporte, handler: controlador.versiones });
  app.get(`${RUTA}/:clave/versiones/:numero`, {
    schema: deVersion,
    preHandler: soloSoporte,
    handler: controlador.version,
  });
  app.get(`${RUTA}/:clave/versiones/:numero/prueba`, {
    schema: deVersion,
    preHandler: soloSoporte,
    handler: controlador.prueba,
  });
}

function rutasQueCarganUnFormato(app: Aplicacion, controlador: PlantillasDeChequeControlador) {
  app.post(RUTA, {
    schema: { tags, body: esquemaPlantillaNueva },
    bodyLimit: LIMITE_DEL_CUERPO_DE_PLANTILLA,
    preHandler: soloSoporte,
    handler: controlador.crear,
  });
  app.post(`${RUTA}/:clave/versiones`, {
    schema: { ...deBase, body: esquemaVersionNueva },
    bodyLimit: LIMITE_DEL_CUERPO_DE_PLANTILLA,
    preHandler: soloSoporte,
    handler: controlador.publicar,
  });
}

function rutasDeEstado(app: Aplicacion, controlador: PlantillasDeChequeControlador) {
  const conMotivo = { ...deBase, body: esquemaMotivoDePlantilla };
  app.post(`${RUTA}/:clave/inactivar`, { schema: conMotivo, preHandler: soloSoporte, handler: controlador.inactivar });
  app.post(`${RUTA}/:clave/reactivar`, { schema: conMotivo, preHandler: soloSoporte, handler: controlador.reactivar });
  app.post(`${RUTA}/:clave/de-fabrica`, { schema: conMotivo, preHandler: soloSoporte, handler: controlador.deFabrica });
}

/** Las bases de cheque de la instalación: solo soporte, sin empresa activa y sin permisos de cuenta. */
export function rutasPlantillasDeCheque(controlador: PlantillasDeChequeControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLectura(app, controlador);
    rutasQueCarganUnFormato(app, controlador);
    rutasDeEstado(app, controlador);
  };
}
