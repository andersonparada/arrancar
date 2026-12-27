import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type {
  SolicitarConfirmacionDeAnulacion,
  SolicitarQuitarAutorizacion,
} from '../aplicacion/casos-uso/embargos/solicitar-sobre-lo-hecho.js';
import type { AnularResolucion } from '../aplicacion/casos-uso/embargos/anular-resolucion.js';
import type { ListarAutorizaciones } from '../aplicacion/casos-uso/embargos/listar-autorizaciones.js';
import type { ListarResoluciones } from '../aplicacion/casos-uso/embargos/listar-resoluciones.js';
import type { ObtenerAutorizacion } from '../aplicacion/casos-uso/embargos/obtener-autorizacion.js';
import type { RegistrarResolucion } from '../aplicacion/casos-uso/embargos/registrar-resolucion.js';
import type { ResolverAutorizacion } from '../aplicacion/casos-uso/embargos/resolver-autorizacion.js';
import type { VerResolucionesQueLiberan } from '../aplicacion/casos-uso/embargos/ver-resoluciones-que-liberan.js';
import type { VerLoLiberable } from '../aplicacion/casos-uso/embargos/ver-lo-liberable.js';
import type { SolicitarReasignacion } from '../aplicacion/casos-uso/embargos/solicitar-reasignacion.js';
import type { VerLoReasignable } from '../aplicacion/casos-uso/embargos/ver-lo-reasignable.js';
import type { SolicitarLiberacion } from '../aplicacion/casos-uso/embargos/solicitar-liberacion.js';
import type { SolicitarDevolucion } from '../aplicacion/casos-uso/embargos/solicitar-devolucion.js';
import type { SolicitarDevolucionDeMas } from '../aplicacion/casos-uso/embargos/solicitar-devolucion-de-mas.js';
import type {
  VerLoRetenidoDeMas,
  VerTodoLoRetenidoDeMas,
} from '../aplicacion/casos-uso/embargos/ver-lo-retenido-de-mas.js';
import { vistaDeDescuentosDe } from './descuentos.controlador.js';
import type {
  ConsultaDeLasQueLiberan,
  ConsultaDeLoLiberable,
  ConsultaDeLoReasignable,
  ReasignacionSolicitada,
  DecisionSolicitada,
  DevolucionSolicitada,
  FiltroDeAutorizaciones,
  LiberacionSolicitada,
  MotivoSolicitado,
  ParamsDeAutorizacion,
  ParamsDeOrden,
  ParamsDeResolucion,
  ResolucionSolicitada,
} from './embargos.esquemas-http.js';

export interface CasosDeUsoDeEmbargos {
  registrarResolucion: RegistrarResolucion;
  anularResolucion: AnularResolucion;
  solicitarDevolucion: SolicitarDevolucion;
  solicitarDevolucionDeMas: SolicitarDevolucionDeMas;
  loRetenidoDeMas: VerLoRetenidoDeMas;
  todoLoRetenidoDeMas: VerTodoLoRetenidoDeMas;
  solicitarLiberacion: SolicitarLiberacion;
  liberable: VerLoLiberable;
  queLiberan: VerResolucionesQueLiberan;
  resolver: ResolverAutorizacion;
  listar: ListarAutorizaciones;
  obtener: ObtenerAutorizacion;
  resoluciones: ListarResoluciones;
  confirmarAnulacion: SolicitarConfirmacionDeAnulacion;
  quitarAutorizacion: SolicitarQuitarAutorizacion;
  solicitarReasignacion: SolicitarReasignacion;
  reasignable: VerLoReasignable;
}

/** Traduce las peticiones HTTP de las resoluciones y autorizaciones de embargos; no contiene reglas. */
export class EmbargosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeEmbargos) {}

  registrarResolucion = async (
    solicitud: FastifyRequest<{ Params: ParamsDeOrden; Body: ResolucionSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const { dejaDeRetenerDesde, ...resto } = solicitud.body;
    const resolucion = await this.casosDeUso.registrarResolucion.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      solicitud: { ...resto, dejaDeRetenerDesde: dejaDeRetenerDesde ?? null },
      vista: vistaDeDescuentosDe(solicitud),
    });
    return respuesta.status(201).send(resolucion);
  };

  anularResolucion = async (
    solicitud: FastifyRequest<{ Params: ParamsDeResolucion; Body: MotivoSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    await this.casosDeUso.anularResolucion.ejecutar(operadorDe(solicitud), {
      resolucionId: solicitud.params.resolucionId,
      motivo: solicitud.body.motivo,
      vista: vistaDeDescuentosDe(solicitud),
    });
    return respuesta.status(204).send();
  };

  solicitarDevolucion = async (
    solicitud: FastifyRequest<{ Params: ParamsDeOrden; Body: DevolucionSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const datos = { descuentoId: solicitud.params.descuentoId, vista: vistaDeDescuentosDe(solicitud) };
    const autorizacion =
      'causa' in solicitud.body
        ? await this.casosDeUso.solicitarDevolucionDeMas.ejecutar(operadorDe(solicitud), {
            ...datos,
            solicitud: solicitud.body,
          })
        : await this.casosDeUso.solicitarDevolucion.ejecutar(operadorDe(solicitud), {
            ...datos,
            solicitud: solicitud.body,
          });
    return respuesta.status(201).send(autorizacion);
  };

  loRetenidoDeMas = (solicitud: FastifyRequest<{ Params: ParamsDeOrden }>) =>
    this.casosDeUso.loRetenidoDeMas.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      vista: vistaDeDescuentosDe(solicitud),
    });

  todoLoRetenidoDeMas = (solicitud: FastifyRequest) =>
    this.casosDeUso.todoLoRetenidoDeMas.ejecutar(operadorDe(solicitud), vistaDeDescuentosDe(solicitud));

  solicitarLiberacion = async (
    solicitud: FastifyRequest<{ Params: ParamsDeOrden; Body: LiberacionSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const autorizacion = await this.casosDeUso.solicitarLiberacion.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      solicitud: solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });
    return respuesta.status(201).send(autorizacion);
  };

  solicitarReasignacion = async (
    solicitud: FastifyRequest<{ Params: ParamsDeOrden; Body: ReasignacionSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const autorizacion = await this.casosDeUso.solicitarReasignacion.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      solicitud: solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });
    return respuesta.status(201).send(autorizacion);
  };

  reasignable = (solicitud: FastifyRequest<{ Params: ParamsDeOrden; Querystring: ConsultaDeLoReasignable }>) =>
    this.casosDeUso.reasignable.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      ...solicitud.query,
      vista: vistaDeDescuentosDe(solicitud),
    });

  liberable = (solicitud: FastifyRequest<{ Params: ParamsDeOrden; Querystring: ConsultaDeLoLiberable }>) =>
    this.casosDeUso.liberable.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      ...solicitud.query,
      vista: vistaDeDescuentosDe(solicitud),
    });

  queLiberan = (solicitud: FastifyRequest<{ Params: ParamsDeOrden; Querystring: ConsultaDeLasQueLiberan }>) =>
    this.casosDeUso.queLiberan.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      ...solicitud.query,
      vista: vistaDeDescuentosDe(solicitud),
    });

  confirmarAnulacion = async (
    solicitud: FastifyRequest<{ Params: ParamsDeOrden; Body: MotivoSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const autorizacion = await this.casosDeUso.confirmarAnulacion.ejecutar(operadorDe(solicitud), {
      id: solicitud.params.descuentoId,
      motivo: solicitud.body.motivo,
      vista: vistaDeDescuentosDe(solicitud),
    });
    return respuesta.status(201).send(autorizacion);
  };

  quitarAutorizacion = async (
    solicitud: FastifyRequest<{ Params: ParamsDeAutorizacion; Body: MotivoSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const autorizacion = await this.casosDeUso.quitarAutorizacion.ejecutar(operadorDe(solicitud), {
      id: solicitud.params.autorizacionId,
      motivo: solicitud.body.motivo,
      vista: vistaDeDescuentosDe(solicitud),
    });
    return respuesta.status(201).send(autorizacion);
  };

  resolver = (solicitud: FastifyRequest<{ Params: ParamsDeAutorizacion; Body: DecisionSolicitada }>) =>
    this.casosDeUso.resolver.ejecutar(operadorDe(solicitud), {
      autorizacionId: solicitud.params.autorizacionId,
      estado: solicitud.body.decision === 'autorizar' ? 'autorizada' : 'rechazada',
      motivo: solicitud.body.motivo,
      revisoElDocumento: solicitud.body.revisoElDocumento,
      huellaDeLoRevisado: solicitud.body.huellaDeLoRevisado,
      vista: vistaDeDescuentosDe(solicitud),
    });

  retirar = (solicitud: FastifyRequest<{ Params: ParamsDeAutorizacion }>) =>
    this.casosDeUso.resolver.ejecutar(operadorDe(solicitud), {
      autorizacionId: solicitud.params.autorizacionId,
      estado: 'retirada',
      vista: vistaDeDescuentosDe(solicitud),
    });

  resoluciones = (solicitud: FastifyRequest<{ Params: ParamsDeOrden }>) =>
    this.casosDeUso.resoluciones.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      vista: vistaDeDescuentosDe(solicitud),
    });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDeAutorizacion }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      autorizacionId: solicitud.params.autorizacionId,
      vista: vistaDeDescuentosDe(solicitud),
    });

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeAutorizaciones }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      estado: solicitud.query.estado ?? null,
      vista: vistaDeDescuentosDe(solicitud),
    });
}
