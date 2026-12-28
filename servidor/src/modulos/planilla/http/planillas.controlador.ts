import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CambiarFechaDePago } from '../aplicacion/casos-uso/planillas/cambiar-fecha-de-pago.js';
import type { CrearPlanilla } from '../aplicacion/casos-uso/planillas/crear-planilla.js';
import type { CrearPlanillaDeFiniquito } from '../aplicacion/casos-uso/finiquito/crear-planilla-de-finiquito.js';
import type { DescartarPlanilla } from '../aplicacion/casos-uso/planillas/descartar-planilla.js';
import type { ListarPlanillas, ObtenerPlanilla } from '../aplicacion/casos-uso/planillas/listar-y-obtener-planillas.js';
import type { SugerirPlanilla } from '../aplicacion/casos-uso/planillas/sugerir-planilla.js';
import type { VistaDeMontos } from '../aplicacion/dto/planilla.dto.js';
import { PERMISO_VER_EMBARGOS } from './descuentos.controlador.js';
import { PERMISO_VER_MONTOS } from './puestos.controlador.js';
import type {
  ConsultaDePlanillas,
  ConsultaDeSugerencia,
  FechaDePagoSolicitada,
  ParamsPlanilla,
  PlanillaSolicitada,
} from './planillas.esquemas-http.js';

export interface CasosDeUsoDePlanillas {
  listar: ListarPlanillas;
  obtener: ObtenerPlanilla;
  sugerir: SugerirPlanilla;
  crear: CrearPlanilla;
  crearFiniquito: CrearPlanillaDeFiniquito;
  descartar: DescartarPlanilla;
  cambiarFechaDePago: CambiarFechaDePago;
}

/** Quién mira: si ve los montos de la planilla. */
export const vistaDeMontosDe = (solicitud: FastifyRequest): VistaDeMontos => ({
  verMontos: contextoDe(solicitud).permisos.has(PERMISO_VER_MONTOS),
  verEmbargos: contextoDe(solicitud).permisos.has(PERMISO_VER_EMBARGOS),
  verNovedades: contextoDe(solicitud).permisos.has('planilla.novedades.ver'),
});

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class PlanillasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDePlanillas) {}

  listar = (solicitud: FastifyRequest<{ Querystring: ConsultaDePlanillas }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      filtro: solicitud.query,
      vista: vistaDeMontosDe(solicitud),
    });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsPlanilla }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      planillaId: solicitud.params.planillaId,
      vista: vistaDeMontosDe(solicitud),
    });

  sugerir = (solicitud: FastifyRequest<{ Querystring: ConsultaDeSugerencia }>) =>
    this.casosDeUso.sugerir.ejecutar(operadorDe(solicitud), solicitud.query.grupoDePagoId);

  crear = async (solicitud: FastifyRequest<{ Body: PlanillaSolicitada }>, respuesta: FastifyReply) => {
    const planilla = await this.casosDeUso.crear.ejecutar(
      operadorDe(solicitud),
      solicitud.body,
      vistaDeMontosDe(solicitud),
    );
    return respuesta.status(201).send(planilla);
  };

  crearFiniquito = async (solicitud: FastifyRequest<{ Body: PlanillaSolicitada }>, respuesta: FastifyReply) => {
    const planilla = await this.casosDeUso.crearFiniquito.ejecutar(
      operadorDe(solicitud),
      solicitud.body,
      vistaDeMontosDe(solicitud),
    );
    return respuesta.status(201).send(planilla);
  };

  cambiarFechaDePago = (solicitud: FastifyRequest<{ Params: ParamsPlanilla; Body: FechaDePagoSolicitada }>) =>
    this.casosDeUso.cambiarFechaDePago.ejecutar(operadorDe(solicitud), {
      planillaId: solicitud.params.planillaId,
      fechaDePago: solicitud.body.fechaDePago,
      vista: vistaDeMontosDe(solicitud),
    });

  descartar = async (solicitud: FastifyRequest<{ Params: ParamsPlanilla }>, respuesta: FastifyReply) => {
    await this.casosDeUso.descartar.ejecutar(operadorDe(solicitud), solicitud.params.planillaId);
    return respuesta.status(204).send();
  };
}
