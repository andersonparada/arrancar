import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularAsignacion } from '../aplicacion/casos-uso/asignaciones/anular-asignacion.js';
import type { AsignarCosto } from '../aplicacion/casos-uso/asignaciones/asignar-costo.js';
import type {
  ListarAsignaciones,
  ObtenerAsignacion,
} from '../aplicacion/casos-uso/asignaciones/consultar-asignaciones.js';
import type { RegistrarRentaEnEspecie } from '../aplicacion/casos-uso/asignaciones/registrar-renta-en-especie.js';
import type { ListarPorAsignar } from '../aplicacion/casos-uso/asignaciones/listar-por-asignar.js';
import type {
  AnulacionDeAsignacionSolicitada,
  AsignacionSolicitada,
  FiltrosDeAsignacionesSolicitados,
  FiltrosPorAsignarSolicitados,
  ParamsAsignacion,
  RentaEnEspecieSolicitada,
} from './asignaciones.esquemas-http.js';
import { vistaDeAsignacionesDe } from './vista-de-asignaciones.js';

export interface CasosDeUsoDeAsignaciones {
  listar: ListarAsignaciones;
  obtener: ObtenerAsignacion;
  asignar: AsignarCosto;
  anular: AnularAsignacion;
  registrarRenta: RegistrarRentaEnEspecie;
  porAsignar: ListarPorAsignar;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class AsignacionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeAsignaciones) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeAsignacionesSolicitados }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      filtros: solicitud.query,
      vista: vistaDeAsignacionesDe(solicitud),
    });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsAsignacion }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      asignacionId: solicitud.params.asignacionId,
      vista: vistaDeAsignacionesDe(solicitud),
    });

  asignar = async (solicitud: FastifyRequest<{ Body: AsignacionSolicitada }>, respuesta: FastifyReply) => {
    const asignacion = await this.casosDeUso.asignar.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDeAsignacionesDe(solicitud),
    });
    return respuesta.status(201).send(asignacion);
  };

  registrarRenta = async (solicitud: FastifyRequest<{ Body: RentaEnEspecieSolicitada }>, respuesta: FastifyReply) => {
    const renta = await this.casosDeUso.registrarRenta.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDeAsignacionesDe(solicitud),
    });
    return respuesta.status(201).send(renta);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsAsignacion; Body: AnulacionDeAsignacionSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      asignacionId: solicitud.params.asignacionId,
      motivo: solicitud.body.motivo,
      vista: vistaDeAsignacionesDe(solicitud),
    });

  porAsignar = (solicitud: FastifyRequest<{ Querystring: FiltrosPorAsignarSolicitados }>) =>
    this.casosDeUso.porAsignar.ejecutar(operadorDe(solicitud), {
      filtros: solicitud.query,
      vista: vistaDeAsignacionesDe(solicitud),
    });
}
