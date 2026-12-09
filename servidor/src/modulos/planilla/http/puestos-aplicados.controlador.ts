import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import type { AplicarPuestoACondiciones } from '../aplicacion/casos-uso/puestos-en-condiciones/aplicar-puesto-a-condiciones.js';
import type { CondicionesVigentesDelPuesto } from '../aplicacion/casos-uso/puestos-en-condiciones/condiciones-vigentes-del-puesto.js';
import { vistaDelTrabajadorDe } from './trabajadores.controlador.js';
import {
  esquemaAplicacionDePuesto,
  esquemaConsultaDeVigentes,
  esquemaParamsPuestoAplicado,
  type AplicacionSolicitada,
  type ConsultaDeVigentes,
  type ParamsPuestoAplicado,
} from './trabajadores.esquemas-http.js';

export interface CasosDePuestosAplicados {
  vigentes: CondicionesVigentesDelPuesto;
  aplicar: AplicarPuestoACondiciones;
}

/** Traduce las peticiones de «aplicar el puesto a sus condiciones»; no contiene reglas de negocio. */
export class PuestosAplicadosControlador {
  constructor(private readonly casos: CasosDePuestosAplicados) {}

  vigentes = (solicitud: FastifyRequest<{ Params: ParamsPuestoAplicado; Querystring: ConsultaDeVigentes }>) =>
    this.casos.vigentes.ejecutar(operadorDe(solicitud), {
      puestoId: solicitud.params.puestoId,
      ...(solicitud.query.fecha ? { fecha: solicitud.query.fecha } : {}),
      vista: vistaDelTrabajadorDe(solicitud),
    });

  aplicar = (solicitud: FastifyRequest<{ Params: ParamsPuestoAplicado; Body: AplicacionSolicitada }>) => {
    const { vigenteDesde, condicionIds, llevarJornada, llevarActividad, claveDeIdempotencia } = solicitud.body;
    return this.casos.aplicar.ejecutar(
      operadorDe(solicitud),
      {
        puestoId: solicitud.params.puestoId,
        vigenteDesde,
        condicionIds,
        llevar: { jornada: llevarJornada, actividad: llevarActividad },
        claveDeIdempotencia,
      },
      vistaDelTrabajadorDe(solicitud),
    );
  };
}

const etiquetas = ['Planilla'];

/** Las condiciones vigentes de un puesto y su aplicación: cambian salarios, así que piden `puestos.aplicar`. */
export function rutasDePuestosAplicados(controlador: PuestosAplicadosControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const params = esquemaParamsPuestoAplicado;
    app.get('/planilla/puestos/:puestoId/condiciones-vigentes', {
      schema: { tags: etiquetas, params, querystring: esquemaConsultaDeVigentes },
      preHandler: proteger({ permiso: 'planilla.puestos.aplicar' }),
      handler: controlador.vigentes,
    });
    app.post('/planilla/puestos/:puestoId/aplicar', {
      schema: { tags: etiquetas, params, body: esquemaAplicacionDePuesto },
      preHandler: proteger({ permiso: 'planilla.puestos.aplicar' }),
      handler: controlador.aplicar,
    });
  };
}
