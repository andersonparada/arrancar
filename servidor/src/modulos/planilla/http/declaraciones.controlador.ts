import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularDeclaracion } from '../aplicacion/casos-uso/declaraciones/anular-declaracion.js';
import type {
  ConsultarAvisosDeDeclaraciones,
  ListarDeclaraciones,
  ObtenerCuotaMinima,
  ObtenerDeclaracion,
} from '../aplicacion/casos-uso/declaraciones/consultas-de-declaraciones.js';
import type { MarcarPresentada } from '../aplicacion/casos-uso/declaraciones/marcar-presentada.js';
import type { PagarDeclaracion } from '../aplicacion/casos-uso/declaraciones/pagar-declaracion.js';
import type { PrepararDeclaracion } from '../aplicacion/casos-uso/declaraciones/preparar-declaracion.js';
import { vistaDeMontosDe } from './planillas.controlador.js';
import type {
  AnulacionDeDeclaracionSolicitada,
  ConsultaDeDeclaraciones,
  PagoDeDeclaracionSolicitado,
  ParamsDeclaracion,
  PrepararDeclaracionSolicitada,
  PresentacionSolicitada,
} from './declaraciones.esquemas-http.js';

export interface CasosDeUsoDeDeclaraciones {
  listar: ListarDeclaraciones;
  obtener: ObtenerDeclaracion;
  cuotaMinima: ObtenerCuotaMinima;
  avisos: ConsultarAvisosDeDeclaraciones;
  preparar: PrepararDeclaracion;
  presentar: MarcarPresentada;
  pagar: PagarDeclaracion;
  anular: AnularDeclaracion;
}

/** La declaración mensual del IGSS; traduce HTTP a casos de uso sin reglas de negocio. Con dinero, nunca va en caché. */
export class DeclaracionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDeclaraciones) {}

  listar = (solicitud: FastifyRequest<{ Querystring: ConsultaDeDeclaraciones }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      estado: solicitud.query.estado,
      vista: vistaDeMontosDe(solicitud),
    });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDeclaracion }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      declaracionId: solicitud.params.declaracionId,
      vista: vistaDeMontosDe(solicitud),
    });

  cuotaMinima = (solicitud: FastifyRequest<{ Params: ParamsDeclaracion }>) =>
    this.casosDeUso.cuotaMinima.ejecutar(operadorDe(solicitud), {
      declaracionId: solicitud.params.declaracionId,
      vista: vistaDeMontosDe(solicitud),
    });

  avisos = (solicitud: FastifyRequest) => this.casosDeUso.avisos.ejecutar(operadorDe(solicitud));

  preparar = async (solicitud: FastifyRequest<{ Body: PrepararDeclaracionSolicitada }>, respuesta: FastifyReply) => {
    const declaracion = await this.casosDeUso.preparar.ejecutar(operadorDe(solicitud), {
      mes: solicitud.body.mes,
      vista: vistaDeMontosDe(solicitud),
    });
    return respuesta.status('vistaPrevia' in declaracion ? 200 : 201).send(declaracion);
  };

  presentar = (solicitud: FastifyRequest<{ Params: ParamsDeclaracion; Body: PresentacionSolicitada }>) =>
    this.casosDeUso.presentar.ejecutar(operadorDe(solicitud), {
      declaracionId: solicitud.params.declaracionId,
      solicitud: solicitud.body,
      vista: vistaDeMontosDe(solicitud),
    });

  pagar = (solicitud: FastifyRequest<{ Params: ParamsDeclaracion; Body: PagoDeDeclaracionSolicitado }>) =>
    this.casosDeUso.pagar.ejecutar(operadorDe(solicitud), {
      declaracionId: solicitud.params.declaracionId,
      solicitud: solicitud.body,
      vista: vistaDeMontosDe(solicitud),
    });

  anular = (solicitud: FastifyRequest<{ Params: ParamsDeclaracion; Body: AnulacionDeDeclaracionSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      declaracionId: solicitud.params.declaracionId,
      solicitud: solicitud.body,
      vista: vistaDeMontosDe(solicitud),
    });
}
