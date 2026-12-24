import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularDepositoDeEfectivo } from '../aplicacion/casos-uso/depositos-de-efectivo/anular-deposito-de-efectivo.js';
import type { ObtenerTopeDelDeposito } from '../aplicacion/casos-uso/depositos-de-efectivo/obtener-tope-del-deposito.js';
import type { CorregirDepositoDeEfectivo } from '../aplicacion/casos-uso/depositos-de-efectivo/corregir-deposito-de-efectivo.js';
import type { ObtenerTopeDeLaCorreccion } from '../aplicacion/casos-uso/depositos-de-efectivo/obtener-tope-de-la-correccion.js';
import type { DepositarEfectivo } from '../aplicacion/casos-uso/depositos-de-efectivo/depositar-efectivo.js';
import type {
  ListarDepositosDeEfectivo,
  ObtenerDepositoDeEfectivo,
  ReporteDeEfectivoSinDepositar,
  ReporteDelDineroSinDepositar,
} from '../aplicacion/casos-uso/depositos-de-efectivo/leer-depositos.js';
import type {
  AnularDepositoSolicitado,
  CorregirDepositoSolicitado,
  DepositarEfectivoSolicitado,
  ListarDepositosSolicitado,
  ParamsDeDeposito,
  TopeDelDepositoSolicitado,
} from './depositos-de-efectivo.esquemas-http.js';

export interface CasosDeUsoDeDepositos {
  depositar: DepositarEfectivo;
  anular: AnularDepositoDeEfectivo;
  listar: ListarDepositosDeEfectivo;
  obtener: ObtenerDepositoDeEfectivo;
  pendientes: ReporteDeEfectivoSinDepositar;
  reporte: ReporteDelDineroSinDepositar;
  tope: ObtenerTopeDelDeposito;
  corregir: CorregirDepositoDeEfectivo;
  topeDeCorreccion: ObtenerTopeDeLaCorreccion;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class DepositosDeEfectivoControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDepositos) {}

  depositar = async (solicitud: FastifyRequest<{ Body: DepositarEfectivoSolicitado }>, respuesta: FastifyReply) => {
    const deposito = await this.casosDeUso.depositar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.code(201).send(deposito);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsDeDeposito; Body: AnularDepositoSolicitado }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), { id: solicitud.params.id, motivo: solicitud.body.motivo });

  listar = (solicitud: FastifyRequest<{ Querystring: ListarDepositosSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDeDeposito }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.id);

  corregir = async (
    solicitud: FastifyRequest<{ Params: ParamsDeDeposito; Body: CorregirDepositoSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const { autorizacionId, ...pedido } = solicitud.body;
    const { id } = solicitud.params;
    const nuevo = await this.casosDeUso.corregir.ejecutar(operadorDe(solicitud), { id, pedido, autorizacionId });
    return respuesta.code(201).send(nuevo);
  };

  topeDeCorreccion = (
    solicitud: FastifyRequest<{ Params: ParamsDeDeposito; Querystring: TopeDelDepositoSolicitado }>,
  ) =>
    this.casosDeUso.topeDeCorreccion.ejecutar(operadorDe(solicitud), {
      id: solicitud.params.id,
      fecha: solicitud.query.fecha,
    });

  tope = (solicitud: FastifyRequest<{ Querystring: TopeDelDepositoSolicitado }>) =>
    this.casosDeUso.tope.ejecutar(operadorDe(solicitud), solicitud.query);

  pendientes = (solicitud: FastifyRequest) => this.verPendientes(operadorDe(solicitud));

  verReporte = (operador: Operador) => this.casosDeUso.reporte.ejecutar(operador);

  verPendientes = (operador: Operador) => this.casosDeUso.pendientes.ejecutar(operador);
}
