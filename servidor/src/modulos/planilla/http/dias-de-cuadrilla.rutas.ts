import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { proteger, type MarcaDeSoporte } from '../../core/compartido/http/guardias.js';
import type { DiasDeCuadrillaControlador } from './dias-de-cuadrilla.controlador.js';
import * as esquemas from './dias-de-cuadrilla.esquemas-http.js';
import { limitarBorradores } from './limite-de-borradores.js';
import { limitarDuplicados } from './limite-de-duplicados.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const RUTA = '/planilla/dias-de-cuadrilla';
const etiquetas = ['Planilla'];
const anotar = (soporte?: MarcaDeSoporte) => proteger({ permiso: 'planilla.dias-de-cuadrilla.crear', soporte });
const darDeAlta = (soporte?: MarcaDeSoporte) => proteger({ permiso: 'planilla.trabajadores.crear', soporte });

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
    preHandler: [anotar('consulta'), darDeAlta('consulta'), limitarDuplicados(app)],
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
  app.get(`${RUTA}/asuetos`, {
    schema: { tags: etiquetas, querystring: esquemas.esquemaConsultaDeAsuetos },
    preHandler: anotar(),
    handler: controlador.asuetos,
  });
  app.get(`${RUTA}/sin-anotar`, {
    schema: { tags: etiquetas, querystring: esquemas.esquemaConsultaDeDiasPorAnotar },
    preHandler: anotar(),
    handler: controlador.sinAnotar,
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

/** Abrir, corregir y anular un día ya guardado. */
function rutasDeUnDia(app: Aplicacion, controlador: DiasDeCuadrillaControlador) {
  const params = z.object({ id: z.uuid() });
  app.get(`${RUTA}/:id`, {
    schema: { tags: etiquetas, params },
    preHandler: proteger({ permiso: 'planilla.dias-de-cuadrilla.ver' }),
    handler: controlador.obtener,
  });
  app.put(`${RUTA}/:id`, {
    schema: { tags: etiquetas, params, body: esquemas.esquemaCorreccion },
    preHandler: proteger({ permiso: 'planilla.dias-de-cuadrilla.editar' }),
    handler: controlador.corregir,
  });
  app.post(`${RUTA}/:id/anular`, {
    schema: { tags: etiquetas, params, body: esquemas.esquemaAnulacion },
    preHandler: proteger({ permiso: 'planilla.dias-de-cuadrilla.anular' }),
    handler: controlador.anular,
  });
}

function rutaDeLasFaltas(app: Aplicacion, controlador: DiasDeCuadrillaControlador) {
  app.get(`${RUTA}/faltas`, {
    schema: { tags: etiquetas, querystring: esquemas.esquemaConsultaDeFaltas },
    preHandler: proteger({ permiso: 'planilla.dias-de-cuadrilla.ver' }),
    handler: controlador.faltas,
  });
}

/** Lo que la oficina atiende: ve importes, así que además de editar el día pide ver montos. */
function rutasDeLaOficina(app: Aplicacion, controlador: DiasDeCuadrillaControlador) {
  const params = z.object({ id: z.uuid() });
  const oficina = () => [
    proteger({ permiso: 'planilla.dias-de-cuadrilla.editar' }),
    proteger({ permiso: 'planilla.montos.ver' }),
  ];
  app.get(`${RUTA}/pendientes`, {
    schema: { tags: etiquetas },
    preHandler: proteger({ permiso: 'planilla.dias-de-cuadrilla.ver' }),
    handler: controlador.pendientes,
  });
  app.post(`${RUTA}/revisiones/:id/atender`, {
    schema: { tags: etiquetas, params, body: esquemas.esquemaAtencion },
    preHandler: oficina(),
    handler: controlador.atender,
  });
  app.post(`${RUTA}/asistencias/:id/sin-trabajo`, {
    schema: { tags: etiquetas, params, body: esquemas.esquemaSinTrabajo },
    preHandler: oficina(),
    handler: controlador.sinTrabajo,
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
    rutasDeUnDia(app, controlador);
    rutasDeApoyo(app, controlador);
    rutasDeLaOficina(app, controlador);
    rutaDeLasFaltas(app, controlador);
    rutasDelBorrador(app, controlador);
    rutasDeLasAltas(app, controlador);
  };
}
