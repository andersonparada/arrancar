import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarTipoDeLabor } from '../aplicacion/casos-uso/tipos-de-labor/actualizar-tipo-de-labor.js';
import type { CrearTipoDeLabor } from '../aplicacion/casos-uso/tipos-de-labor/crear-tipo-de-labor.js';
import type { ListarTiposDeLabor } from '../aplicacion/casos-uso/tipos-de-labor/listar-tipos-de-labor.js';
import type { ObtenerTipoDeLabor } from '../aplicacion/casos-uso/tipos-de-labor/obtener-tipo-de-labor.js';
import type { EliminarTipoDeLabor } from '../aplicacion/casos-uso/tipos-de-labor/eliminar-tipo-de-labor.js';
import type { TipoDeLaborSolicitado, ParamsTipoDeLabor } from './tipos-de-labor.esquemas-http.js';

export interface CasosDeUsoDeTiposDeLabor {
  listar: ListarTiposDeLabor;
  obtener: ObtenerTipoDeLabor;
  crear: CrearTipoDeLabor;
  actualizar: ActualizarTipoDeLabor;
  eliminar: EliminarTipoDeLabor;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class TiposDeLaborControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeTiposDeLabor) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsTipoDeLabor }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.tipoDeLaborId);

  crear = async (solicitud: FastifyRequest<{ Body: TipoDeLaborSolicitado }>, respuesta: FastifyReply) => {
    const tipoDeLabor = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(tipoDeLabor);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsTipoDeLabor; Body: TipoDeLaborSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      tipoDeLaborId: solicitud.params.tipoDeLaborId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsTipoDeLabor }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.tipoDeLaborId);
    return respuesta.status(204).send();
  };
}
