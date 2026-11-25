import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularConteo } from '../aplicacion/casos-uso/conteos/anular-conteo.js';
import type { AbrirConteo } from '../aplicacion/casos-uso/conteos/abrir-conteo.js';
import type { CerrarConteo } from '../aplicacion/casos-uso/conteos/cerrar-conteo.js';
import type { ContarArticulo } from '../aplicacion/casos-uso/conteos/contar-articulo.js';
import type {
  ListarConteos,
  ObtenerActaDeConteo,
  ObtenerConteo,
} from '../aplicacion/casos-uso/conteos/obtener-y-listar-conteos.js';
import type {
  CierreDeConteoSolicitado,
  ConteoDeArticuloSolicitado,
  ConteoSolicitado,
  FiltrosDeConteosSolicitados,
  MotivoDeConteoSolicitado,
  ParamsConteo,
} from './conteos.esquemas-http.js';

export interface CasosDeUsoDeConteos {
  abrir: AbrirConteo;
  contar: ContarArticulo;
  cerrar: CerrarConteo;
  anular: AnularConteo;
  listar: ListarConteos;
  obtener: ObtenerConteo;
  acta: ObtenerActaDeConteo;
}

/** Traduce las peticiones HTTP del inventario físico a casos de uso; no contiene reglas de negocio. */
export class ConteosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeConteos) {}

  abrir = async (solicitud: FastifyRequest<{ Body: ConteoSolicitado }>, respuesta: FastifyReply) => {
    const conteo = await this.casosDeUso.abrir.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(conteo);
  };

  contar = (solicitud: FastifyRequest<{ Params: ParamsConteo; Body: ConteoDeArticuloSolicitado }>) =>
    this.casosDeUso.contar.ejecutar(operadorDe(solicitud), {
      conteoId: solicitud.params.conteoId,
      ...solicitud.body,
    });

  cerrar = (solicitud: FastifyRequest<{ Params: ParamsConteo; Body: CierreDeConteoSolicitado }>) =>
    this.casosDeUso.cerrar.ejecutar(operadorDe(solicitud), {
      conteoId: solicitud.params.conteoId,
      ...solicitud.body,
    });

  anular = (solicitud: FastifyRequest<{ Params: ParamsConteo; Body: MotivoDeConteoSolicitado }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      conteoId: solicitud.params.conteoId,
      motivo: solicitud.body.motivo,
    });

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeConteosSolicitados }>) => {
    const { desde, hasta, ...resto } = solicitud.query;
    const filtros = { ...resto, desde: desde ?? undefined, hasta: hasta ?? undefined };
    return this.casosDeUso.listar.ejecutar(operadorDe(solicitud), filtros);
  };

  obtener = (solicitud: FastifyRequest<{ Params: ParamsConteo }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.conteoId);

  acta = (solicitud: FastifyRequest<{ Params: ParamsConteo }>) =>
    this.casosDeUso.acta.ejecutar(operadorDe(solicitud), solicitud.params.conteoId);
}
