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
import type { RecorteDeSaldosDelDeposito } from '../aplicacion/apoyo/depositos-de-efectivo/recorte-de-saldos.js';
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
  constructor(
    private readonly casosDeUso: CasosDeUsoDeDepositos,
    private readonly recorte: RecorteDeSaldosDelDeposito,
  ) {}

  depositar = async (solicitud: FastifyRequest<{ Body: DepositarEfectivoSolicitado }>, respuesta: FastifyReply) => {
    const operador = operadorDe(solicitud);
    const deposito = await this.casosDeUso.depositar.ejecutar(operador, solicitud.body);
    return respuesta.code(201).send(await this.recorte.aUno(operador, deposito));
  };

  anular = async (solicitud: FastifyRequest<{ Params: ParamsDeDeposito; Body: AnularDepositoSolicitado }>) => {
    const operador = operadorDe(solicitud);
    const pedido = { id: solicitud.params.id, motivo: solicitud.body.motivo };
    return this.recorte.aUno(operador, await this.casosDeUso.anular.ejecutar(operador, pedido));
  };

  listar = async (solicitud: FastifyRequest<{ Querystring: ListarDepositosSolicitado }>) => {
    const operador = operadorDe(solicitud);
    const { filas, total } = await this.casosDeUso.listar.ejecutar(operador, solicitud.query);
    return { filas: await this.recorte.aplicar(operador, filas), total };
  };

  obtener = async (solicitud: FastifyRequest<{ Params: ParamsDeDeposito }>) => {
    const operador = operadorDe(solicitud);
    return this.recorte.aUno(operador, await this.casosDeUso.obtener.ejecutar(operador, solicitud.params.id));
  };

  corregir = async (
    solicitud: FastifyRequest<{ Params: ParamsDeDeposito; Body: CorregirDepositoSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const { autorizacionId, ...pedido } = solicitud.body;
    const { id } = solicitud.params;
    const operador = operadorDe(solicitud);
    const nuevo = await this.casosDeUso.corregir.ejecutar(operador, { id, pedido, autorizacionId });
    return respuesta.code(201).send(await this.recorte.aUno(operador, nuevo));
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
