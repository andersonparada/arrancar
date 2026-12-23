import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { AccesoDenegado } from '../../core/compartido/aplicacion/errores.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type {
  ListasDeCultivosPedidas,
  ObtenerCatalogosDeCultivos,
} from '../aplicacion/casos-uso/catalogos/obtener-catalogos-de-cultivos.js';
import type { TomarAvisoDeGanado } from '../aplicacion/casos-uso/semillas/tomar-aviso-de-ganado.js';

const PERMISOS_DE_SIEMBRAS = [
  'cultivos.ciclos.ver',
  'cultivos.ciclos.crear',
  'cultivos.ciclos.editar',
  'cultivos.plantaciones.ver',
  'cultivos.plantaciones.crear',
  'cultivos.plantaciones.editar',
];
const PERMISOS_DE_ALTA = [
  'cultivos.ciclos.crear',
  'cultivos.ciclos.editar',
  'cultivos.plantaciones.crear',
  'cultivos.plantaciones.editar',
];

/** Las labores y las aplicaciones comparten ciclos abiertos, localidades y tipos de labor para elegir. */
const PERMISOS_DE_LABORES = [
  'cultivos.labores.ver',
  'cultivos.labores.crear',
  'cultivos.aplicaciones.ver',
  'cultivos.aplicaciones.crear',
];

/** Asignar, repartir y cargar depreciación comparten localidades, ciclos abiertos y rubros. */
const PERMISOS_DE_COSTOS = [
  'cultivos.asignaciones.ver',
  'cultivos.asignaciones.crear',
  'cultivos.repartos.ver',
  'cultivos.repartos.crear',
  'cultivos.cargos-por-depreciacion.ver',
  'cultivos.cargos-por-depreciacion.crear',
];

/** Quien pesa o anota pérdidas recibe solo los ciclos en curso y sus productos: no necesita ver ciclos ni costos. */
const PERMISOS_DE_COSECHA = ['cultivos.cosechas.crear', 'cultivos.perdidas.crear'];

/** Quien solo revisa cosechas o pérdidas recibe las localidades para filtrar, sin productos ni bodegas. */
const PERMISOS_PARA_REVISAR_COSECHAS = ['cultivos.cosechas.ver', 'cultivos.perdidas.ver'];

const tieneAlguno = (solicitud: FastifyRequest, permisos: string[]) =>
  permisos.some((permiso) => solicitud.contexto?.permisos?.has(permiso));

/** Qué listas puede pedir quien llama, según las ventanas que sus permisos le dejan usar. */
const listasPedidas = (solicitud: FastifyRequest): ListasDeCultivosPedidas => ({
  siembras: tieneAlguno(solicitud, PERMISOS_DE_SIEMBRAS),
  altaDeSiembras: tieneAlguno(solicitud, PERMISOS_DE_ALTA),
  presupuesto: tieneAlguno(solicitud, ['cultivos.ciclos.editar']) && tieneAlguno(solicitud, ['cultivos.costos.ver']),
  labores: tieneAlguno(solicitud, PERMISOS_DE_LABORES),
  asignaciones: tieneAlguno(solicitud, PERMISOS_DE_COSTOS),
  cosechas: tieneAlguno(solicitud, PERMISOS_DE_COSECHA),
  bodegasParaCosechar: tieneAlguno(solicitud, ['cultivos.cosechas.crear']),
  revisarCosechas: tieneAlguno(solicitud, PERMISOS_PARA_REVISAR_COSECHAS),
});

/**
 * `GET /cultivos/catalogos`: las localidades, parcelas, cultivos, variedades, destinos, rubros y tipos de labor que
 * piden las ventanas de ciclos, plantaciones y presupuesto, sin pedir los permisos de Parcelas ni de los catálogos.
 * Cada lista exige poder usar la ventana que la ocupa.
 *
 * `POST /cultivos/catalogos/aviso-de-ganado`: la línea de lo que se activó al encender Ganadería, una sola vez.
 */
export function rutasDeCatalogos(
  obtener: ObtenerCatalogosDeCultivos,
  aviso: TomarAvisoDeGanado,
): FastifyPluginAsyncZod {
  return async (app) => {
    app.post('/cultivos/catalogos/aviso-de-ganado', {
      schema: { tags: ['Cultivos'] },
      preHandler: proteger({ permiso: 'cultivos.cultivos.ver' }),
      handler: (solicitud) => aviso.ejecutar(operadorDe(solicitud)),
    });
    app.get('/cultivos/catalogos', {
      schema: { tags: ['Cultivos'] },
      preHandler: proteger({ modulo: 'cultivos' }),
      handler: (solicitud) => {
        const pedidas = listasPedidas(solicitud);
        if (!Object.values(pedidas).some(Boolean)) throw new AccesoDenegado();
        return obtener.ejecutar(operadorDe(solicitud), pedidas);
      },
    });
  };
}
