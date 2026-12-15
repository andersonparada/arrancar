import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularCargoDeDepreciacion } from '../aplicacion/casos-uso/cargos-de-depreciacion/anular-cargo.js';
import type {
  ListarCargosDeDepreciacion,
  ObtenerCargoDeDepreciacion,
} from '../aplicacion/casos-uso/cargos-de-depreciacion/consultar-cargos.js';
import type { ProponerCargosDeDepreciacion } from '../aplicacion/casos-uso/cargos-de-depreciacion/proponer-cargos.js';
import type { RegistrarCargosDeDepreciacion } from '../aplicacion/casos-uso/cargos-de-depreciacion/registrar-cargos.js';
import type {
  AnulacionDeCargoSolicitada,
  CargosSolicitados,
  FiltrosDeCargosSolicitados,
  ParamsCargo,
  PropuestaDeCargosSolicitada,
} from './cargos-de-depreciacion.esquemas-http.js';
import { vistaDeCargosDe } from './vista-de-cargos.js';

export interface CasosDeUsoDeCargos {
  listar: ListarCargosDeDepreciacion;
  obtener: ObtenerCargoDeDepreciacion;
  proponer: ProponerCargosDeDepreciacion;
  registrar: RegistrarCargosDeDepreciacion;
  anular: AnularCargoDeDepreciacion;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class CargosDeDepreciacionControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCargos) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeCargosSolicitados }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      filtros: solicitud.query,
      vista: vistaDeCargosDe(solicitud),
    });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsCargo }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      cargoId: solicitud.params.cargoId,
      vista: vistaDeCargosDe(solicitud),
    });

  proponer = (solicitud: FastifyRequest<{ Querystring: PropuestaDeCargosSolicitada }>) =>
    this.casosDeUso.proponer.ejecutar(operadorDe(solicitud), {
      ...solicitud.query,
      vista: vistaDeCargosDe(solicitud),
    });

  registrar = async (solicitud: FastifyRequest<{ Body: CargosSolicitados }>, respuesta: FastifyReply) => {
    const cargos = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDeCargosDe(solicitud),
    });
    return respuesta.status(201).send(cargos);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsCargo; Body: AnulacionDeCargoSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      cargoId: solicitud.params.cargoId,
      motivo: solicitud.body.motivo,
      vista: vistaDeCargosDe(solicitud),
    });
}
