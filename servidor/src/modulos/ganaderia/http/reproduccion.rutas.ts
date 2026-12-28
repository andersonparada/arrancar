import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { ReproduccionControlador } from './reproduccion.controlador.js';
import {
  esquemaAnulacionDeParto,
  esquemaCamada,
  esquemaDestete,
  esquemaDiagnostico,
  esquemaFiltroDeEventosDeReproduccion,
  esquemaFiltroDePartos,
  esquemaParamsAnimalConReproduccion,
  esquemaParamsDiagnostico,
  esquemaParamsParto,
  esquemaParamsServicio,
  esquemaParto,
  esquemaSecado,
  esquemaServicio,
} from './reproduccion.esquemas-http.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const etiquetas = ['Ganadería'];
const SERVICIOS = '/ganaderia/servicios';
const DIAGNOSTICOS = '/ganaderia/diagnosticos';
const PARTOS = '/ganaderia/partos';
const CAMADAS = '/ganaderia/camadas';
const PENDIENTES = '/ganaderia/reproduccion/pendientes';
const ANIMAL = '/ganaderia/animales/:animalId';

const ver = () => proteger({ permiso: 'ganaderia.reproduccion.ver' });
const crear = () => proteger({ permiso: 'ganaderia.reproduccion.crear' });
const porAnimal = { tags: etiquetas, params: esquemaParamsAnimalConReproduccion };

function rutasDeLectura(app: Aplicacion, controlador: ReproduccionControlador) {
  const filtro = { tags: etiquetas, querystring: esquemaFiltroDeEventosDeReproduccion };
  app.get(SERVICIOS, { schema: filtro, preHandler: ver(), handler: controlador.listarServicios });
  app.get(`${SERVICIOS}/:servicioId`, {
    schema: { tags: etiquetas, params: esquemaParamsServicio },
    preHandler: ver(),
    handler: controlador.obtenerServicio,
  });
  app.get(DIAGNOSTICOS, { schema: filtro, preHandler: ver(), handler: controlador.listarDiagnosticos });
  app.get(PENDIENTES, { schema: { tags: etiquetas }, preHandler: ver(), handler: controlador.pendientes });
  rutasDeLecturaPorId(app, controlador);
}

function rutasDeLecturaPorId(app: Aplicacion, controlador: ReproduccionControlador) {
  app.get(`${DIAGNOSTICOS}/:diagnosticoId`, {
    schema: { tags: etiquetas, params: esquemaParamsDiagnostico },
    preHandler: ver(),
    handler: controlador.obtenerDiagnostico,
  });
  app.get(PARTOS, {
    schema: { tags: etiquetas, querystring: esquemaFiltroDePartos },
    preHandler: ver(),
    handler: controlador.listarPartos,
  });
  app.get(`${PARTOS}/:partoId`, {
    schema: { tags: etiquetas, params: esquemaParamsParto },
    preHandler: ver(),
    handler: controlador.obtenerParto,
  });
  app.get(`${ANIMAL}/reproduccion`, { schema: porAnimal, preHandler: ver(), handler: controlador.deLaHembra });
}

/** Registrar un servicio, un diagnóstico o un parto, secar y destetar es `.crear`. */
function rutasDeRegistro(app: Aplicacion, controlador: ReproduccionControlador) {
  app.post(SERVICIOS, {
    schema: { tags: etiquetas, body: esquemaServicio },
    preHandler: crear(),
    handler: controlador.registrarServicio,
  });
  app.post(DIAGNOSTICOS, {
    schema: { tags: etiquetas, body: esquemaDiagnostico },
    preHandler: crear(),
    handler: controlador.registrarDiagnostico,
  });
  app.post(PARTOS, {
    schema: { tags: etiquetas, body: esquemaParto },
    preHandler: crear(),
    handler: controlador.registrarParto,
  });
  app.post(CAMADAS, {
    schema: { tags: etiquetas, body: esquemaCamada },
    preHandler: crear(),
    handler: controlador.registrarCamada,
  });
  rutasDeCicloDeLaHembra(app, controlador);
}

function rutasDeCicloDeLaHembra(app: Aplicacion, controlador: ReproduccionControlador) {
  app.post(`${ANIMAL}/secado`, {
    schema: { ...porAnimal, body: esquemaSecado },
    preHandler: crear(),
    handler: controlador.secar,
  });
  app.post(`${ANIMAL}/destete`, {
    schema: { ...porAnimal, body: esquemaDestete },
    preHandler: crear(),
    handler: controlador.destetar,
  });
}

/** Eliminar un servicio o un diagnóstico es `.eliminar`; anular un parto, `.anular`. */
function rutasDeBaja(app: Aplicacion, controlador: ReproduccionControlador) {
  const eliminar = () => proteger({ permiso: 'ganaderia.reproduccion.eliminar' });
  app.delete(`${SERVICIOS}/:servicioId`, {
    schema: { tags: etiquetas, params: esquemaParamsServicio },
    preHandler: eliminar(),
    handler: controlador.eliminarServicio,
  });
  app.delete(`${DIAGNOSTICOS}/:diagnosticoId`, {
    schema: { tags: etiquetas, params: esquemaParamsDiagnostico },
    preHandler: eliminar(),
    handler: controlador.eliminarDiagnostico,
  });
  app.post(`${PARTOS}/:partoId/anulacion`, {
    schema: { tags: etiquetas, params: esquemaParamsParto, body: esquemaAnulacionDeParto },
    preHandler: proteger({ permiso: 'ganaderia.reproduccion.anular' }),
    handler: controlador.anularParto,
  });
}

export function rutasReproduccion(controlador: ReproduccionControlador): FastifyPluginAsyncZod {
  return async (app) => {
    rutasDeLectura(app, controlador);
    rutasDeRegistro(app, controlador);
    rutasDeBaja(app, controlador);
  };
}
