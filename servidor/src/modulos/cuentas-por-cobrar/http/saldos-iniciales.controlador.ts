import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AplicarACuentaDeApertura } from '../aplicacion/casos-uso/cobros/aplicar-a-cuenta-de-apertura.js';
import type { ListarCargosParaApertura } from '../aplicacion/casos-uso/cobros/listar-cargos-para-apertura.js';
import type { CorregirSaldoInicial } from '../aplicacion/casos-uso/saldos-iniciales/corregir-saldo-inicial.js';
import type { CrearSaldoInicial } from '../aplicacion/casos-uso/saldos-iniciales/crear-saldo-inicial.js';
import type { EliminarSaldoInicial } from '../aplicacion/casos-uso/saldos-iniciales/eliminar-saldo-inicial.js';
import type {
  ListarSaldosIniciales,
  ObtenerSaldoInicial,
} from '../aplicacion/casos-uso/saldos-iniciales/leer-saldos-iniciales.js';
import type { ObtenerCuadreDeSaldosIniciales } from '../aplicacion/casos-uso/saldos-iniciales/obtener-cuadre-de-saldos-iniciales.js';
import type {
  AplicarAAperturaSolicitado,
  EliminarSaldoInicialSolicitado,
  FiltroDeSaldosInicialesSolicitado,
  ParamsDeClienteDeApertura,
  ParamsDeSaldoInicial,
  SaldoInicialSolicitado,
} from './saldos-iniciales.esquemas-http.js';

export interface CasosDeUsoDeSaldosIniciales {
  crear: CrearSaldoInicial;
  corregir: CorregirSaldoInicial;
  eliminar: EliminarSaldoInicial;
  listar: ListarSaldosIniciales;
  obtener: ObtenerSaldoInicial;
  cuadre: ObtenerCuadreDeSaldosIniciales;
  apertura: AplicarACuentaDeApertura;
  cargosParaApertura: ListarCargosParaApertura;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class SaldosInicialesControlador {
  constructor(private readonly casos: CasosDeUsoDeSaldosIniciales) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeSaldosInicialesSolicitado }>) =>
    this.casos.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDeSaldoInicial }>) =>
    this.casos.obtener.ejecutar(operadorDe(solicitud), solicitud.params.id);

  cuadre = (solicitud: FastifyRequest) => this.casos.cuadre.ejecutar(operadorDe(solicitud));

  crear = async (solicitud: FastifyRequest<{ Body: SaldoInicialSolicitado }>, respuesta: FastifyReply) =>
    respuesta.code(201).send(await this.casos.crear.ejecutar(operadorDe(solicitud), solicitud.body));

  corregir = (solicitud: FastifyRequest<{ Params: ParamsDeSaldoInicial; Body: SaldoInicialSolicitado }>) =>
    this.casos.corregir.ejecutar(operadorDe(solicitud), { id: solicitud.params.id, solicitud: solicitud.body });

  eliminar = async (
    solicitud: FastifyRequest<{ Params: ParamsDeSaldoInicial; Body: EliminarSaldoInicialSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const { id } = solicitud.params;
    await this.casos.eliminar.ejecutar(operadorDe(solicitud), { id, motivo: solicitud.body.motivo });
    return respuesta.code(204).send();
  };

  cargosParaApertura = (solicitud: FastifyRequest<{ Params: ParamsDeClienteDeApertura }>) =>
    this.casos.cargosParaApertura.ejecutar(operadorDe(solicitud), solicitud.params.clienteId);

  aplicarAApertura = async (solicitud: FastifyRequest<{ Body: AplicarAAperturaSolicitado }>, respuesta: FastifyReply) =>
    respuesta.code(201).send(await this.casos.apertura.ejecutar(operadorDe(solicitud), solicitud.body));
}
