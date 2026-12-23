import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { InactivarForma, ReactivarForma } from '../aplicacion/casos-uso/labores/cambiar-estado-de-forma.js';
import type { CrearForma } from '../aplicacion/casos-uso/labores/crear-forma.js';
import type { EditarForma } from '../aplicacion/casos-uso/labores/editar-forma.js';
import type { EliminarForma } from '../aplicacion/casos-uso/labores/eliminar-forma.js';
import { vistaDeLabores } from './labores.controlador.js';
import type { FormaSolicitada, ParamsForma, ParamsLabor } from './labores.esquemas-http.js';

export interface CasosDeUsoDeFormas {
  crear: CrearForma;
  editar: EditarForma;
  inactivar: InactivarForma;
  reactivar: ReactivarForma;
  eliminar: EliminarForma;
}

type ConForma = FastifyRequest<{ Params: ParamsForma }>;

export class FormasDeLaborControlador {
  constructor(private readonly casos: CasosDeUsoDeFormas) {}

  crear = async (
    solicitud: FastifyRequest<{ Params: ParamsLabor; Body: FormaSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const labor = await this.casos.crear.ejecutar(operadorDe(solicitud), {
      laborId: solicitud.params.laborId,
      solicitud: solicitud.body,
      vista: vistaDeLabores(solicitud),
    });
    return respuesta.status(201).send(labor);
  };

  editar = (solicitud: FastifyRequest<{ Params: ParamsForma; Body: FormaSolicitada }>) =>
    this.casos.editar.ejecutar(operadorDe(solicitud), {
      ...solicitud.params,
      solicitud: solicitud.body,
      vista: vistaDeLabores(solicitud),
    });

  inactivar = (solicitud: ConForma) =>
    this.casos.inactivar.ejecutar(operadorDe(solicitud), { ...solicitud.params, vista: vistaDeLabores(solicitud) });

  reactivar = (solicitud: ConForma) =>
    this.casos.reactivar.ejecutar(operadorDe(solicitud), { ...solicitud.params, vista: vistaDeLabores(solicitud) });

  eliminar = async (solicitud: ConForma, respuesta: FastifyReply) => {
    await this.casos.eliminar.ejecutar(operadorDe(solicitud), solicitud.params);
    return respuesta.status(204).send();
  };
}
