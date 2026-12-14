import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularDivision } from '../aplicacion/casos-uso/divisiones/anular-division.js';
import type { ListarDivisiones, ObtenerDivision } from '../aplicacion/casos-uso/divisiones/consultar-divisiones.js';
import type { DividirCiclo } from '../aplicacion/casos-uso/divisiones/dividir-ciclo.js';
import type {
  AnulacionDeDivisionSolicitada,
  DivisionSolicitada,
  FiltrosDeDivisionesSolicitados,
  ParamsDeCicloADividir,
  ParamsDivision,
} from './divisiones.esquemas-http.js';
import { vistaDeDivisionesDe } from './vista-de-divisiones.js';

export interface CasosDeUsoDeDivisiones {
  listar: ListarDivisiones;
  obtener: ObtenerDivision;
  dividir: DividirCiclo;
  anular: AnularDivision;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class DivisionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDivisiones) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeDivisionesSolicitados }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      filtros: solicitud.query,
      vista: vistaDeDivisionesDe(solicitud),
    });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDivision }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      divisionId: solicitud.params.divisionId,
      vista: vistaDeDivisionesDe(solicitud),
    });

  dividir = async (
    solicitud: FastifyRequest<{ Params: ParamsDeCicloADividir; Body: DivisionSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const division = await this.casosDeUso.dividir.ejecutar(operadorDe(solicitud), {
      cicloId: solicitud.params.cicloId,
      solicitud: solicitud.body,
      vista: vistaDeDivisionesDe(solicitud),
    });
    return respuesta.status(201).send(division);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsDivision; Body: AnulacionDeDivisionSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      divisionId: solicitud.params.divisionId,
      motivo: solicitud.body.motivo,
      vista: vistaDeDivisionesDe(solicitud),
    });
}
