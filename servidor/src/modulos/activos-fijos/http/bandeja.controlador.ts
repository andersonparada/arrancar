import type { FastifyReply, FastifyRequest } from 'fastify';
import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CompletarDescarte } from '../aplicacion/casos-uso/bandeja/completar-descarte.js';
import type { ListarPorCompletar } from '../aplicacion/casos-uso/bandeja/listar-por-completar.js';
import type { ProponerGastoDeLinea } from '../aplicacion/casos-uso/bandeja/proponer-gasto.js';
import type { DescartarLinea } from '../aplicacion/casos-uso/bandeja/descartar-linea.js';
import type { DevolverLineaALaBandeja } from '../aplicacion/casos-uso/bandeja/devolver-linea.js';
import type { ListarDescartadas } from '../aplicacion/casos-uso/bandeja/listar-descartadas.js';
import type { ListarBandeja } from '../aplicacion/casos-uso/bandeja/listar-bandeja.js';
import type { CapitalizarLineas } from '../aplicacion/casos-uso/costos/capitalizar-lineas.js';
import type { SolicitudDeCapitalizacion } from '../aplicacion/dto/capitalizacion.dto.js';
import type {
  CapitalizacionSolicitada,
  DescarteSolicitado,
  CompletarSolicitado,
  FiltrosDeBandejaSolicitados,
  FiltrosDeDescartadasSolicitados,
  ParamsDescarte,
  ParamsLinea,
} from './bandeja.esquemas-http.js';

export interface CasosDeUsoDeBandeja {
  listar: ListarBandeja;
  descartadas: ListarDescartadas;
  capitalizar: CapitalizarLineas;
  descartar: DescartarLinea;
  devolver: DevolverLineaALaBandeja;
  proponerGasto: ProponerGastoDeLinea;
  porCompletar: ListarPorCompletar;
  completar: CompletarDescarte;
}

/** El monto llega como texto con dos decimales y los casos de uso trabajan en centavos enteros. */
function aSolicitud({ asignaciones }: CapitalizacionSolicitada): SolicitudDeCapitalizacion {
  return { asignaciones: asignaciones.map(({ monto, ...resto }) => ({ ...resto, montoCentavos: aCentavos(monto) })) };
}

/** Traduce las peticiones HTTP de la bandeja a casos de uso; no contiene reglas de negocio. */
export class BandejaControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeBandeja) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeBandejaSolicitados }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  descartadas = (solicitud: FastifyRequest<{ Querystring: FiltrosDeDescartadasSolicitados }>) =>
    this.casosDeUso.descartadas.ejecutar(operadorDe(solicitud), solicitud.query);

  capitalizar = async (solicitud: FastifyRequest<{ Body: CapitalizacionSolicitada }>, respuesta: FastifyReply) => {
    const resultado = await this.casosDeUso.capitalizar.ejecutar(operadorDe(solicitud), aSolicitud(solicitud.body));
    return respuesta.status(201).send(resultado);
  };

  descartar = (solicitud: FastifyRequest<{ Params: ParamsLinea; Body: DescarteSolicitado }>) =>
    this.casosDeUso.descartar.ejecutar(operadorDe(solicitud), {
      lineaId: solicitud.params.lineaId,
      ...solicitud.body,
    });

  proponerGasto = (solicitud: FastifyRequest<{ Params: ParamsLinea }>) =>
    this.casosDeUso.proponerGasto.ejecutar(operadorDe(solicitud), solicitud.params.lineaId);

  porCompletar = (solicitud: FastifyRequest) => this.casosDeUso.porCompletar.ejecutar(operadorDe(solicitud));

  completar = (solicitud: FastifyRequest<{ Params: ParamsDescarte; Body: CompletarSolicitado }>) =>
    this.casosDeUso.completar.ejecutar(operadorDe(solicitud), {
      descarteId: solicitud.params.descarteId,
      ...solicitud.body,
    });

  devolver = (solicitud: FastifyRequest<{ Params: ParamsLinea }>) =>
    this.casosDeUso.devolver.ejecutar(operadorDe(solicitud), solicitud.params.lineaId);
}
