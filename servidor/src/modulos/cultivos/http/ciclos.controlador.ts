import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularCiclo } from '../aplicacion/casos-uso/ciclos/anular-ciclo.js';
import type { CrearCiclo } from '../aplicacion/casos-uso/ciclos/crear-ciclo.js';
import type { EliminarCiclo } from '../aplicacion/casos-uso/ciclos/eliminar-ciclo.js';
import type { EditarCiclo } from '../aplicacion/casos-uso/ciclos/editar-ciclo.js';
import type { ListarCiclos } from '../aplicacion/casos-uso/ciclos/listar-ciclos.js';
import type { ObtenerCiclo } from '../aplicacion/casos-uso/ciclos/obtener-ciclo.js';
import type { RegistrarSiembra } from '../aplicacion/casos-uso/ciclos/registrar-siembra.js';
import type {
  CicloSolicitado,
  EdicionDeCicloSolicitada,
  FiltrosDeCiclosSolicitados,
  ParamsCiclo,
} from './ciclos.esquemas-http.js';

export interface CasosDeUsoDeCiclos {
  listar: ListarCiclos;
  obtener: ObtenerCiclo;
  crear: CrearCiclo;
  editar: EditarCiclo;
  sembrar: RegistrarSiembra;
  anular: AnularCiclo;
  eliminar: EliminarCiclo;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class CiclosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCiclos) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeCiclosSolicitados }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsCiclo }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.cicloId);

  crear = async (solicitud: FastifyRequest<{ Body: CicloSolicitado }>, respuesta: FastifyReply) => {
    const ciclo = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(ciclo);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsCiclo; Body: EdicionDeCicloSolicitada }>) =>
    this.casosDeUso.editar.ejecutar(operadorDe(solicitud), {
      cicloId: solicitud.params.cicloId,
      solicitud: solicitud.body,
    });

  sembrar = (solicitud: FastifyRequest<{ Params: ParamsCiclo; Body: { fecha: string } }>) =>
    this.casosDeUso.sembrar.ejecutar(operadorDe(solicitud), {
      cicloId: solicitud.params.cicloId,
      fecha: solicitud.body.fecha,
    });

  anular = (solicitud: FastifyRequest<{ Params: ParamsCiclo; Body: { motivo: string } }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      cicloId: solicitud.params.cicloId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsCiclo }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.cicloId);
    return respuesta.status(204).send();
  };
}
