import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnotarAcuse } from '../aplicacion/casos-uso/informes/anotar-acuse.js';
import type { AnularInforme } from '../aplicacion/casos-uso/informes/anular-informe.js';
import type { ListarInformes } from '../aplicacion/casos-uso/informes/listar-informes.js';
import type { RegistrarInforme } from '../aplicacion/casos-uso/informes/registrar-informe.js';
import { vistaDeDescuentosDe } from './descuentos.controlador.js';
import type {
  AcuseSolicitado,
  AnulacionDeInformeSolicitada,
  InformeSolicitado,
  ParamsDeInforme,
  ParamsDeInformesDeOrden,
} from './informes.esquemas-http.js';

export interface CasosDeUsoDeInformes {
  listar: ListarInformes;
  registrar: RegistrarInforme;
  acuse: AnotarAcuse;
  anular: AnularInforme;
}

/** Traduce las peticiones HTTP de los informes al juzgado; no contiene reglas. */
export class InformesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeInformes) {}

  listar = (solicitud: FastifyRequest<{ Params: ParamsDeInformesDeOrden }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      vista: vistaDeDescuentosDe(solicitud),
    });

  registrar = async (
    solicitud: FastifyRequest<{ Params: ParamsDeInformesDeOrden; Body: InformeSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const informe = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      solicitud: solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });
    return respuesta.status(201).send(informe);
  };

  acuse = (solicitud: FastifyRequest<{ Params: ParamsDeInforme; Body: AcuseSolicitado }>) =>
    this.casosDeUso.acuse.ejecutar(operadorDe(solicitud), {
      informeId: solicitud.params.informeId,
      acuse: solicitud.body.acuse,
      vista: vistaDeDescuentosDe(solicitud),
    });

  anular = async (
    solicitud: FastifyRequest<{ Params: ParamsDeInforme; Body: AnulacionDeInformeSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    await this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      informeId: solicitud.params.informeId,
      motivo: solicitud.body.motivo,
      vista: vistaDeDescuentosDe(solicitud),
    });
    return respuesta.status(204).send();
  };
}
