import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { DiasDeCuadrillaControlador } from './dias-de-cuadrilla.controlador.js';
import * as esquemas from './dias-de-cuadrilla.esquemas-http.js';
import { limitarBorradores } from './limite-de-borradores.js';
import { limitarDuplicados } from './limite-de-duplicados.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const RUTA = '/planilla/dias-de-cuadrilla';
const etiquetas = ['Planilla'];
const anotar = () => proteger({ permiso: 'planilla.dias-de-cuadrilla.crear' });
const darDeAlta = () => proteger({ permiso: 'planilla.trabajadores.crear' });

/** Las de las personas nuevas piden, además, poder registrar trabajadores. */
function rutasDeLasAltas(app: Aplicacion, controlador: DiasDeCuadrillaControlador) {
  app.get(`${RUTA}/datos-para-altas`, {
    schema: { tags: etiquetas, querystring: esquemas.esquemaConsultaDeLaPantalla },
    preHandler: [anotar(), darDeAlta()],
    handler: controlador.datosParaLasAltas,
  });
  app.get(`${RUTA}/personas-fuera`, {
    schema: { tags: etiquetas, querystring: esquemas.esquemaConsultaDeFueraDelDia },
    preHandler: [anotar(), darDeAlta()],
    handler: controlador.fueraDelDia,
  });
  // Busca en toda la empresa (CWE-204): solo quien puede dar de alta, y con límite por minuto.
  app.post(`${RUTA}/posibles-duplicados`, {
    schema: { tags: etiquetas, body: esquemas.esquemaDuplicadosDelDia },
    preHandler: [anotar(), darDeAlta(), limitarDuplicados(app)],
    handler: controlador.posiblesDuplicados,
  });
}

/** Para elegir de qué cuadrilla es el día y para agregar a quien no salió en la propuesta. */
function rutasDeApoyo(app: Aplicacion, controlador: DiasDeCuadrillaControlador) {
  app.get(`${RUTA}/cuadrillas`, {
    schema: { tags: etiquetas },
    preHandler: anotar(),
    handler: controlador.cuadrillas,
  });
  app.get(`${RUTA}/personas`, {
    schema: { tags: etiquetas, querystring: esquemas.esquemaConsultaDePersonasDelDia },
    preHandler: anotar(),
    handler: controlador.personas,
  });
}

function rutasDelBorrador(app: Aplicacion, controlador: DiasDeCuadrillaControlador) {
  app.put(`${RUTA}/borrador`, {
    schema: { tags: etiquetas, body: esquemas.esquemaBorrador },
    preHandler: [anotar(), limitarBorradores(app)],
    handler: controlador.guardarBorrador,
  });
  app.delete(`${RUTA}/borrador`, {
    schema: { tags: etiquetas, querystring: esquemas.esquemaConsultaDeLaPantalla },
    preHandler: anotar(),
    handler: controlador.descartarBorrador,
  });
}

export function rutasDiasDeCuadrilla(controlador: DiasDeCuadrillaControlador): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(`${RUTA}/pantalla`, {
      schema: { tags: etiquetas, querystring: esquemas.esquemaConsultaDeLaPantalla },
      preHandler: anotar(),
      handler: controlador.pantalla,
    });
    app.post(RUTA, {
      schema: { tags: etiquetas, body: esquemas.esquemaDia },
      preHandler: anotar(),
      handler: controlador.guardar,
    });
    rutasDeApoyo(app, controlador);
    rutasDelBorrador(app, controlador);
    rutasDeLasAltas(app, controlador);
  };
}
