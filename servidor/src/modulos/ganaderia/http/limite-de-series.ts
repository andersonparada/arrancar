import type { FastifyInstance } from 'fastify';
import { DemasiadasSolicitudes } from '../../core/compartido/dominio/errores.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';

/** Constante de seguridad (CWE-770): cada solicitud en serie mueve hasta 1,000 animales (`diseno-ganaderia.md` §6.3). */
const SERIES_POR_MINUTO = 30;

/** Se pidieron demasiadas operaciones en serie en poco tiempo (HTTP 429). */
export class DemasiadasSeries extends DemasiadasSolicitudes {
  readonly codigo = 'demasiadas_series';

  constructor() {
    super('Hizo demasiadas operaciones en serie en poco tiempo. Espere un minuto e intente de nuevo.');
  }
}

/** Un solo manejador por aplicación: cada `app.rateLimit()` crea su propio contador y el límite sería por ruta. */
const manejadores = new WeakMap<object, ReturnType<FastifyInstance['rateLimit']>>();

/**
 * Guardia que limita por usuario las rutas en serie de Ganadería (trasladar, agregar y sacar animales del lote, y las
 * que lleguen con las capturas de la manga). Va después de la cadena de guardias (`proteger`).
 */
export function limitarSeries(app: FastifyInstance) {
  const existente = manejadores.get(app.rateLimit);
  if (existente) return existente;
  const nuevo = app.rateLimit({
    max: SERIES_POR_MINUTO,
    timeWindow: '1 minute',
    keyGenerator: (solicitud) => `series-de-ganaderia:${contextoDe(solicitud).usuario.id}`,
    errorResponseBuilder: () => new DemasiadasSeries(),
  });
  manejadores.set(app.rateLimit, nuevo);
  return nuevo;
}
