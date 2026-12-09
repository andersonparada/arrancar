import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CopiarPresupuesto } from '../aplicacion/casos-uso/presupuesto/copiar-presupuesto.js';
import type { EliminarRenglonDePresupuesto } from '../aplicacion/casos-uso/presupuesto/eliminar-renglon-de-presupuesto.js';
import type { GuardarRenglonDePresupuesto } from '../aplicacion/casos-uso/presupuesto/guardar-renglon-de-presupuesto.js';
import type { ListarPresupuesto } from '../aplicacion/casos-uso/presupuesto/listar-presupuesto.js';
import type { ParamsCiclo } from './ciclos.esquemas-http.js';
import type { CopiaSolicitada, ParamsDeRenglon, RenglonSolicitado } from './presupuesto.esquemas-http.js';

export interface CasosDeUsoDePresupuesto {
  listar: ListarPresupuesto;
  guardar: GuardarRenglonDePresupuesto;
  eliminar: EliminarRenglonDePresupuesto;
  copiar: CopiarPresupuesto;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class PresupuestoControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDePresupuesto) {}

  listar = (solicitud: FastifyRequest<{ Params: ParamsCiclo }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.params.cicloId);

  crear = async (
    solicitud: FastifyRequest<{ Params: ParamsCiclo; Body: RenglonSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const renglon = await this.casosDeUso.guardar.ejecutar(operadorDe(solicitud), {
      cicloId: solicitud.params.cicloId,
      renglonId: null,
      solicitud: solicitud.body,
    });
    return respuesta.status(201).send(renglon);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsDeRenglon; Body: RenglonSolicitado }>) =>
    this.casosDeUso.guardar.ejecutar(operadorDe(solicitud), {
      cicloId: solicitud.params.cicloId,
      renglonId: solicitud.params.renglonId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsDeRenglon }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params);
    return respuesta.status(204).send();
  };

  copiar = (solicitud: FastifyRequest<{ Params: ParamsCiclo; Body: CopiaSolicitada }>) =>
    this.casosDeUso.copiar.ejecutar(operadorDe(solicitud), {
      cicloId: solicitud.params.cicloId,
      solicitud: solicitud.body,
    });
}
