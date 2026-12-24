import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../core/compartido/dominio/fecha-local.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import { leerArchivoDeExcel } from '../../core/intercambio/http/leer-archivo-de-excel.js';
import { limitarImportaciones } from '../../core/intercambio/http/limite-de-importaciones.js';
import { esquemaParamsCiclo } from './ciclos.esquemas-http.js';
import type { ProduccionesEsperadasControlador } from './producciones-esperadas.controlador.js';
import { esquemaProduccionesEsperadas } from './producciones-esperadas.esquemas-http.js';
import { enviarExcel, esquemaDeImportacion, type IntercambioDePresupuesto } from './presupuesto.rutas.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

/** El Excel de la producción esperada de un ciclo: se arma por ciclo porque cada fila se guarda en el ciclo de la ruta. */
export type IntercambioDeProduccionesEsperadas = IntercambioDePresupuesto;

const etiquetas = ['Cultivos'];
const RUTA = '/cultivos/ciclos/:cicloId/producciones-esperadas';
const conCiclo = { tags: etiquetas, params: esquemaParamsCiclo };

const hoy = () => fechaLocalEn(new Date(), ZONA_HORARIA_POR_OMISION);

function rutasDeDescarga(app: Aplicacion, intercambioDe: IntercambioDeProduccionesEsperadas) {
  app.get(
    `${RUTA}/exportar`,
    { schema: conCiclo, preHandler: proteger({ permiso: 'cultivos.ciclos.exportar' }) },
    async (solicitud, respuesta) =>
      enviarExcel(
        respuesta,
        `producciones-esperadas-${hoy()}`,
        await intercambioDe(solicitud.params.cicloId).exportar(operadorDe(solicitud)),
      ),
  );
  app.get(
    `${RUTA}/plantilla`,
    { schema: conCiclo, preHandler: proteger({ permiso: 'cultivos.ciclos.importar' }) },
    async (solicitud, respuesta) =>
      enviarExcel(
        respuesta,
        'plantilla-producciones-esperadas',
        await intercambioDe(solicitud.params.cicloId).plantilla(),
      ),
  );
}

function rutaDeImportar(app: Aplicacion, intercambioDe: IntercambioDeProduccionesEsperadas) {
  app.post(
    `${RUTA}/importar`,
    {
      schema: { ...conCiclo, querystring: esquemaDeImportacion },
      preHandler: [proteger({ permiso: 'cultivos.ciclos.importar', soporte: 'nunca' }), limitarImportaciones(app)],
    },
    async (solicitud) =>
      intercambioDe(solicitud.params.cicloId).importar(operadorDe(solicitud), {
        contenido: await leerArchivoDeExcel(solicitud),
        ensayo: solicitud.query.ensayo === 'true',
      }),
  );
}

/** Ver y guardar la producción esperada por coproducto de un ciclo, con su Excel. */
export function rutasProduccionesEsperadas(
  controlador: ProduccionesEsperadasControlador,
  intercambioDe: IntercambioDeProduccionesEsperadas,
): FastifyPluginAsyncZod {
  return async (app) => {
    app.get(RUTA, {
      schema: conCiclo,
      preHandler: proteger({ permiso: 'cultivos.ciclos.ver' }),
      handler: controlador.listar,
    });
    app.put(RUTA, {
      schema: { ...conCiclo, body: esquemaProduccionesEsperadas },
      preHandler: proteger({ permiso: 'cultivos.ciclos.editar' }),
      handler: controlador.guardar,
    });
    rutasDeDescarga(app, intercambioDe);
    rutaDeImportar(app, intercambioDe);
  };
}
