import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ListarRetiros, ObtenerRetiro } from '../aplicacion/casos-uso/pagos/consultas-de-pagos.js';
import type { AbrirRetiro } from '../aplicacion/casos-uso/retiros/abrir-retiro.js';
import type { AnularRetiro } from '../aplicacion/casos-uso/retiros/anular-retiro.js';
import type { LiquidarRetiro } from '../aplicacion/casos-uso/retiros/liquidar-retiro.js';
import type { RepartirRetiro } from '../aplicacion/casos-uso/retiros/repartir-retiro.js';
import { vistaDeMontosDe } from './planillas.controlador.js';
import type {
  AnulacionDeRetiroSolicitada,
  ConsultaDeRetiros,
  LiquidacionSolicitada,
  ParamsRetiro,
  RepartoSolicitado,
  RetiroSolicitado,
} from './pagos.esquemas-http.js';

export interface CasosDeUsoDeRetiros {
  listar: ListarRetiros;
  obtener: ObtenerRetiro;
  abrir: AbrirRetiro;
  repartir: RepartirRetiro;
  liquidar: LiquidarRetiro;
  anular: AnularRetiro;
}

/** Los retiros de efectivo para pagar sueldos; traduce HTTP a casos de uso sin reglas de negocio. */
export class RetirosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeRetiros) {}

  listar = (solicitud: FastifyRequest<{ Querystring: ConsultaDeRetiros }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      ...(solicitud.query.estado ? { estado: solicitud.query.estado } : {}),
      vista: vistaDeMontosDe(solicitud),
    });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsRetiro }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      retiroId: solicitud.params.retiroId,
      vista: vistaDeMontosDe(solicitud),
    });

  abrir = async (solicitud: FastifyRequest<{ Body: RetiroSolicitado }>, respuesta: FastifyReply) => {
    const retiro = await this.casosDeUso.abrir.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDeMontosDe(solicitud),
    });
    return respuesta.status(201).send(retiro);
  };

  repartir = async (
    solicitud: FastifyRequest<{ Params: ParamsRetiro; Body: RepartoSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const pago = await this.casosDeUso.repartir.ejecutar(operadorDe(solicitud), {
      retiroId: solicitud.params.retiroId,
      solicitud: solicitud.body,
      vista: vistaDeMontosDe(solicitud),
    });
    return respuesta.status(201).send(pago);
  };

  liquidar = (solicitud: FastifyRequest<{ Params: ParamsRetiro; Body: LiquidacionSolicitada }>) =>
    this.casosDeUso.liquidar.ejecutar(operadorDe(solicitud), {
      retiroId: solicitud.params.retiroId,
      solicitud: solicitud.body,
      vista: vistaDeMontosDe(solicitud),
      puedeAnular: contextoDe(solicitud).permisos.has('planilla.pagos.anular'),
    });

  anular = (solicitud: FastifyRequest<{ Params: ParamsRetiro; Body: AnulacionDeRetiroSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      retiroId: solicitud.params.retiroId,
      solicitud: solicitud.body,
      vista: vistaDeMontosDe(solicitud),
    });
}
