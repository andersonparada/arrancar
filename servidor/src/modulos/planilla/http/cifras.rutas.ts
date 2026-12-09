import type { FastifyInstance, FastifyPluginAsync } from 'fastify';
import type { ZodType } from 'zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { CalendarioControlador } from './calendario.controlador.js';
import type { ControladorDeCifra } from './cifras.controlador.js';
import {
  esquemaConsultaDelCalendario,
  esquemaConsultaDeVigencia,
  type ConsultaDeVigencia,
} from './cifras.esquemas-http.js';

const tags = ['Planilla: parámetros legales'];
const ver = () => proteger({ permiso: 'planilla.parametros.ver' });
/** Soporte carga las cifras sin elegir empresa: son de toda la instalación (el permiso es `soloSuperacceso`). */
const soporte = () => proteger({ soloSuperacceso: true });

/** Registra las rutas de una tabla de cifras en el servidor. */
export type RegistroDeCifra = (app: FastifyInstance) => void;

/**
 * Las rutas de una tabla de cifras: todos con sesión leen (`ver`) y solo soporte agrega, sin empresa activa.
 * Soporte también las lee en `/plataforma<ruta>` para su panel, sin empresa ni módulo.
 */
export function cifraEnRutas<Fila, Nueva>(
  ruta: string,
  esquemaDelCuerpo: ZodType,
  controlador: ControladorDeCifra<Fila, Nueva>,
): RegistroDeCifra {
  return (app) => {
    app.get<{ Querystring: ConsultaDeVigencia }>(ruta, {
      schema: { tags, querystring: esquemaConsultaDeVigencia },
      preHandler: ver(),
      handler: controlador.listar,
    });
    app.get<{ Querystring: ConsultaDeVigencia }>(`/plataforma${ruta}`, {
      schema: { tags, querystring: esquemaConsultaDeVigencia },
      preHandler: soporte(),
      handler: controlador.listar,
    });
    app.post<{ Body: Nueva }>(ruta, {
      schema: { tags, body: esquemaDelCuerpo },
      preHandler: soporte(),
      handler: controlador.agregar,
    });
  };
}

export function rutasDeCifras(
  tablas: readonly RegistroDeCifra[],
  calendario: CalendarioControlador,
): FastifyPluginAsync {
  return async (app) => {
    tablas.forEach((registrar) => registrar(app));
    app.get<{ Querystring: { anio: number } }>('/planilla/parametros/asuetos/calendario', {
      schema: { tags, querystring: esquemaConsultaDelCalendario },
      preHandler: ver(),
      handler: calendario.listar,
    });
  };
}
