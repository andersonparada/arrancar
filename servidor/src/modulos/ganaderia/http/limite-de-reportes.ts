import type { FastifyInstance } from 'fastify';
import { DemasiadasSolicitudes } from '../../core/compartido/dominio/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';

/** Constantes de seguridad (CWE-770, `diseno-ganaderia.md` §6.3): los reportes recorren toda la historia del hato. */
const CONSULTAS_POR_MINUTO = 30;
const EXPORTACIONES_POR_MINUTO = 10;

/** Se pidieron demasiados reportes en poco tiempo (HTTP 429). */
export class DemasiadosReportes extends DemasiadasSolicitudes {
  readonly codigo = 'demasiados_reportes';

  constructor() {
    super('Pidió demasiados reportes en poco tiempo. Espere un minuto e intente de nuevo.');
  }
}

type Limitador = ReturnType<FastifyInstance['rateLimit']>;

/** Un manejador por aplicación y clase: cada `app.rateLimit()` crea su propio contador y el límite sería por ruta. */
const manejadores = new WeakMap<object, Map<string, Limitador>>();

function limitador(app: FastifyInstance, datos: { clase: string; max: number }): Limitador {
  const porClase = manejadores.get(app.rateLimit) ?? new Map<string, Limitador>();
  manejadores.set(app.rateLimit, porClase);
  const existente = porClase.get(datos.clase);
  if (existente) return existente;
  const nuevo = app.rateLimit({
    max: datos.max,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `${datos.clase}-de-ganaderia:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: () => new DemasiadosReportes(),
  });
  porClase.set(datos.clase, nuevo);
  return nuevo;
}

/** Guardia de las consultas pesadas (movimiento del hato, existencias, kárdex y conteo): 30 por minuto por usuario. */
export const limitarConsultasDeReportes = (app: FastifyInstance): Limitador =>
  limitador(app, { clase: 'reportes', max: CONSULTAS_POR_MINUTO });

/** Guardia de los Excel de los reportes: 10 por minuto por usuario. */
export const limitarExportacionesDeReportes = (app: FastifyInstance): Limitador =>
  limitador(app, { clase: 'exportaciones', max: EXPORTACIONES_POR_MINUTO });
