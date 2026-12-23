import type { FastifyInstance, FastifyReply } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { fechaLocalEn, ZONA_HORARIA_POR_OMISION } from '../../compartido/dominio/fecha-local.js';
import { proteger } from '../../compartido/http/guardias.js';
import { operadorDe } from '../../compartido/http/operador-de-la-solicitud.js';
import type { IntercambioDeRecurso } from '../aplicacion/intercambio-de-recurso.js';
import type { Validador } from '../aplicacion/lectura-de-filas.js';
import { leerArchivoDeExcel } from './leer-archivo-de-excel.js';
import { limitarImportaciones } from './limite-de-importaciones.js';

type Aplicacion = Parameters<FastifyPluginAsyncZod>[0];

const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export interface OpcionesDeIntercambio {
  /** La ruta del recurso: `/ganado/animales`. */
  ruta: string;
  /** Para el nombre del archivo: `animales` → `animales-2026-09-28.xlsx`. */
  archivo: string;
  /**
   * Sin `exportar` no hay ruta para exportar (operación no las trae: lo
   * registrado se consulta en los reportes); sin `importar` no hay ni plantilla
   * ni importar (reportes solo exporta: se consulta e imprime, no se carga).
   */
  permisos: { importar?: string; exportar?: string };
  /** Lo que se usa del intercambio; sus tipos de registro y solicitud no le importan a las rutas. */
  intercambio: Pick<IntercambioDeRecurso<unknown, unknown, unknown>, 'exportar' | 'plantilla' | 'importar'>;
  /** Si se pasa, la ruta de exportar valida `?querystring` con este esquema y se lo pasa a `intercambio.exportar`. */
  filtro?: z.ZodType;
  /** Si la ruta lleva parámetros (`/bancos/chequeras/:chequeraId/...`), su esquema: se unen al filtro que recibe `exportar`. */
  params?: z.ZodType;
  /** Guardias que corren después de la cadena de permisos al exportar (por ejemplo, un límite de solicitudes por usuario). */
  guardiasDeExportar?: ReturnType<FastifyInstance['rateLimit']>[];
  /** Si se pasa, el nombre del archivo lleva la fecha que devuelva (p. ej. el corte del reporte) y no la de hoy. */
  fechaDelNombre?: (consulta: Record<string, unknown>) => string | undefined;
}

/** El esquema Zod de la solicitud, como validador de filas importadas. */
export const validadorDeZod =
  <Esquema extends z.ZodType>(esquema: Esquema): Validador<z.output<Esquema>> =>
  (datos) => {
    const resultado = esquema.safeParse(datos);
    if (resultado.success) return { datos: resultado.data };
    return {
      errores: resultado.error.issues.map(({ path, message }) => ({ campo: String(path[0] ?? ''), mensaje: message })),
    };
  };

function enviarExcel(respuesta: FastifyReply, nombre: string, contenido: Buffer) {
  return respuesta
    .header('Content-Type', TIPO_EXCEL)
    .header('Content-Disposition', `attachment; filename="${nombre}.xlsx"`)
    .send(contenido);
}

const esquemaDeImportacion = z.object({ ensayo: z.enum(['true', 'false']).default('true') });

/**
 * Las rutas para exportar, bajar la plantilla e importar un recurso, cada una
 * con su permiso: ver una lista no da derecho a llevársela entera.
 */
export function rutasDeIntercambio(app: Aplicacion, opciones: OpcionesDeIntercambio) {
  if (opciones.permisos.exportar) rutaDeExportar(app, opciones, opciones.permisos.exportar);
  if (opciones.permisos.importar) rutasDeImportar(app, opciones, opciones.permisos.importar);
}

/** El filtro de la exportación: lo de la ruta y lo de la consulta, si el recurso los declara. */
function filtroDeLaSolicitud(
  { filtro, params }: OpcionesDeIntercambio,
  solicitud: { query: unknown; params: unknown },
) {
  if (!filtro && !params) return undefined;
  return { ...(filtro ? (solicitud.query as object) : {}), ...(params ? (solicitud.params as object) : {}) };
}

function rutaDeExportar(app: Aplicacion, opciones: OpcionesDeIntercambio, permiso: string) {
  const { ruta, archivo, intercambio, filtro, params, fechaDelNombre } = opciones;
  app.get(
    `${ruta}/exportar`,
    {
      schema: { ...(filtro ? { querystring: filtro } : {}), ...(params ? { params } : {}) },
      preHandler: [proteger({ permiso }), ...(opciones.guardiasDeExportar ?? [])],
    },
    async (solicitud, respuesta) => {
      const operador = operadorDe(solicitud);
      const consulta = filtro ? (solicitud.query as Record<string, unknown>) : undefined;
      const fecha = (consulta && fechaDelNombre?.(consulta)) ?? fechaLocalEn(new Date(), ZONA_HORARIA_POR_OMISION);
      const contenido = await intercambio.exportar(operador, filtroDeLaSolicitud(opciones, solicitud));
      return enviarExcel(respuesta, `${archivo}-${fecha}`, contenido);
    },
  );
}

function rutasDeImportar(app: Aplicacion, { ruta, archivo, intercambio }: OpcionesDeIntercambio, permiso: string) {
  const importar = proteger({ permiso });
  app.get(`${ruta}/plantilla`, { preHandler: importar }, async (solicitud, respuesta) =>
    enviarExcel(respuesta, `plantilla-${archivo}`, await intercambio.plantilla(operadorDe(solicitud))),
  );
  app.post(
    `${ruta}/importar`,
    { schema: { querystring: esquemaDeImportacion }, preHandler: [importar, limitarImportaciones(app)] },
    async (solicitud) =>
      intercambio.importar(operadorDe(solicitud), {
        contenido: await leerArchivoDeExcel(solicitud),
        ensayo: solicitud.query.ensayo === 'true',
      }),
  );
}
