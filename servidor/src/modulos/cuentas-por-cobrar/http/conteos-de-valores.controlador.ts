import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularAjusteDeConteo } from '../aplicacion/casos-uso/conteos-de-valores/anular-ajuste-de-conteo.js';
import type { ContarElDinero } from '../aplicacion/casos-uso/conteos-de-valores/contar-el-dinero.js';
import type { ListarConteos, ObtenerConteo } from '../aplicacion/casos-uso/conteos-de-valores/leer-conteos.js';
import type { RegistrarAjusteDeConteo } from '../aplicacion/casos-uso/conteos-de-valores/registrar-ajuste-de-conteo.js';
import type {
  AnularAjusteSolicitado,
  ContarElDineroSolicitado,
  ListarConteosSolicitado,
  ParamsDeConteo,
  RegistrarAjusteSolicitado,
} from './conteos-de-valores.esquemas-http.js';

export interface CasosDeUsoDeConteos {
  contar: ContarElDinero;
  listar: ListarConteos;
  obtener: ObtenerConteo;
  ajustar: RegistrarAjusteDeConteo;
  anularAjuste: AnularAjusteDeConteo;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class ConteosDeValoresControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeConteos) {}

  contar = async (solicitud: FastifyRequest<{ Body: ContarElDineroSolicitado }>, respuesta: FastifyReply) => {
    const conteo = await this.casosDeUso.contar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.code(201).send(conteo);
  };

  listar = (solicitud: FastifyRequest<{ Querystring: ListarConteosSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDeConteo }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.id);

  ajustar = async (
    solicitud: FastifyRequest<{ Params: ParamsDeConteo; Body: RegistrarAjusteSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const pedido = { conteoId: solicitud.params.id, ...solicitud.body };
    const conteo = await this.casosDeUso.ajustar.ejecutar(operadorDe(solicitud), pedido);
    return respuesta.code(201).send(conteo);
  };

  anularAjuste = (solicitud: FastifyRequest<{ Params: ParamsDeConteo; Body: AnularAjusteSolicitado }>) =>
    this.casosDeUso.anularAjuste.ejecutar(operadorDe(solicitud), {
      id: solicitud.params.id,
      motivo: solicitud.body.motivo,
    });
}
