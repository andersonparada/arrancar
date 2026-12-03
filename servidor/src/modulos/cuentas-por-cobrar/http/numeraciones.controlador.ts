import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarNumeracion } from '../aplicacion/casos-uso/numeraciones/actualizar-numeracion.js';
import type { CrearNumeracion } from '../aplicacion/casos-uso/numeraciones/crear-numeracion.js';
import type { EliminarNumeracion } from '../aplicacion/casos-uso/numeraciones/eliminar-numeracion.js';
import type { FijarNumeroInicial } from '../aplicacion/casos-uso/numeraciones/fijar-numero-inicial.js';
import type { ListarNumeraciones } from '../aplicacion/casos-uso/numeraciones/listar-numeraciones.js';
import type { ObtenerNumeracion } from '../aplicacion/casos-uso/numeraciones/obtener-numeracion.js';
import type { ReemplazarNumeracion } from '../aplicacion/casos-uso/numeraciones/reemplazar-numeracion.js';
import type {
  CambioDeNumeracionSolicitado,
  NumeracionNuevaSolicitada,
  NumeroInicialSolicitado,
  ParamsNumeracion,
  ReemplazoSolicitado,
} from './numeraciones.esquemas-http.js';

export interface CasosDeUsoDeNumeraciones {
  listar: ListarNumeraciones;
  obtener: ObtenerNumeracion;
  crear: CrearNumeracion;
  actualizar: ActualizarNumeracion;
  reemplazar: ReemplazarNumeracion;
  fijarNumeroInicial: FijarNumeroInicial;
  eliminar: EliminarNumeracion;
}

type ConId<Cuerpo = undefined> = FastifyRequest<{ Params: ParamsNumeracion; Body: Cuerpo }>;

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class NumeracionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeNumeraciones) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: ConId) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.numeracionId);

  crear = async (solicitud: FastifyRequest<{ Body: NumeracionNuevaSolicitada }>, respuesta: FastifyReply) => {
    const numeracion = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(numeracion);
  };

  actualizar = (solicitud: ConId<CambioDeNumeracionSolicitado>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      numeracionId: solicitud.params.numeracionId,
      solicitud: solicitud.body,
    });

  reemplazar = async (solicitud: ConId<ReemplazoSolicitado>, respuesta: FastifyReply) => {
    const nueva = await this.casosDeUso.reemplazar.ejecutar(operadorDe(solicitud), {
      numeracionId: solicitud.params.numeracionId,
      ...solicitud.body,
    });
    return respuesta.status(201).send(nueva);
  };

  fijarNumeroInicial = (solicitud: ConId<NumeroInicialSolicitado>) =>
    this.casosDeUso.fijarNumeroInicial.ejecutar(operadorDe(solicitud), {
      numeracionId: solicitud.params.numeracionId,
      numero: solicitud.body.numero,
    });

  eliminar = async (solicitud: ConId, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.numeracionId);
    return respuesta.status(204).send();
  };
}
