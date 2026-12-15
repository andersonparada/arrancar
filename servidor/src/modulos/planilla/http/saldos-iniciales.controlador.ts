import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CorregirSaldoInicial } from '../aplicacion/casos-uso/saldos-iniciales/corregir-saldo-inicial.js';
import type { CrearSaldoInicial } from '../aplicacion/casos-uso/saldos-iniciales/crear-saldo-inicial.js';
import type { EliminarSaldoInicial } from '../aplicacion/casos-uso/saldos-iniciales/eliminar-saldo-inicial.js';
import type {
  ListarPersonasParaSaldo,
  ListarSaldosIniciales,
  ObtenerSaldoInicial,
  ObtenerTotalesDeSaldos,
} from '../aplicacion/casos-uso/saldos-iniciales/consultas-de-saldos-iniciales.js';
import type {
  CorreccionDeSaldoInicialSolicitada,
  ParamsSaldoInicial,
  SaldoInicialSolicitado,
} from './saldos-iniciales.esquemas-http.js';

export interface CasosDeUsoDeSaldosIniciales {
  listar: ListarSaldosIniciales;
  personas: ListarPersonasParaSaldo;
  obtener: ObtenerSaldoInicial;
  totales: ObtenerTotalesDeSaldos;
  crear: CrearSaldoInicial;
  corregir: CorregirSaldoInicial;
  eliminar: EliminarSaldoInicial;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class SaldosInicialesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeSaldosIniciales) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  personas = (solicitud: FastifyRequest) => this.casosDeUso.personas.ejecutar(operadorDe(solicitud));

  totales = (solicitud: FastifyRequest) => this.casosDeUso.totales.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsSaldoInicial }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.saldoId);

  crear = async (solicitud: FastifyRequest<{ Body: SaldoInicialSolicitado }>, respuesta: FastifyReply) => {
    const saldo = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(saldo);
  };

  corregir = (solicitud: FastifyRequest<{ Params: ParamsSaldoInicial; Body: CorreccionDeSaldoInicialSolicitada }>) =>
    this.casosDeUso.corregir.ejecutar(operadorDe(solicitud), {
      saldoId: solicitud.params.saldoId,
      datos: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsSaldoInicial }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.saldoId);
    return respuesta.status(204).send();
  };
}
