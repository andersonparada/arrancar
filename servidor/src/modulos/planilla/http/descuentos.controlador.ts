import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularCondonacion } from '../aplicacion/casos-uso/descuentos/anular-condonacion.js';
import type { ListarCondonaciones } from '../aplicacion/casos-uso/descuentos/listar-condonaciones.js';
import type { AnularDescuento } from '../aplicacion/casos-uso/descuentos/anular-descuento.js';
import type { CrearDescuento } from '../aplicacion/casos-uso/descuentos/crear-descuento.js';
import type { EditarDescuento } from '../aplicacion/casos-uso/descuentos/editar-descuento.js';
import type {
  ListarConceptosElegibles,
  ListarDescuentos,
  ObtenerDescuento,
} from '../aplicacion/casos-uso/descuentos/listar-y-obtener-descuentos.js';
import type { PlanDelAnticipo } from '../aplicacion/casos-uso/descuentos/plan-del-anticipo.js';
import type { PagarAnticipo } from '../aplicacion/casos-uso/descuentos/pagar-anticipo.js';
import type { RegistrarAnticipo } from '../aplicacion/casos-uso/descuentos/registrar-anticipo.js';
import type { TerminarDescuento } from '../aplicacion/casos-uso/descuentos/terminar-descuento.js';
import type { VistaDeDescuentos } from '../aplicacion/dto/descuento.dto.js';
import type {
  AnticipoSolicitado,
  AnulacionDeDescuentoSolicitada,
  ConsultaDeDescuentos,
  DescuentoSolicitado,
  EdicionDeDescuentoSolicitada,
  MotivoDeDescuentoSolicitado,
  TerminacionDeDescuentoSolicitada,
  PagoDeAnticipoSolicitado,
  ParamsDeCondonacion,
  ParamsDescuento,
  PlanDeAnticipoSolicitado,
} from './descuentos.esquemas-http.js';
import { PERMISO_VER_MONTOS } from './puestos.controlador.js';

export const PERMISO_VER_EMBARGOS = 'planilla.embargos.ver';
export const PERMISO_PAGAR_ANTICIPOS = 'planilla.anticipos.pagar';
export const PERMISO_CONDONAR_ANTICIPOS = 'planilla.anticipos.condonar';

/** Quién mira: si ve montos, si ve embargos y si paga anticipos. */
export const vistaDeDescuentosDe = (solicitud: FastifyRequest): VistaDeDescuentos => {
  const { permisos } = contextoDe(solicitud);
  return {
    verMontos: permisos.has(PERMISO_VER_MONTOS),
    verEmbargos: permisos.has(PERMISO_VER_EMBARGOS),
    pagarAnticipos: permisos.has(PERMISO_PAGAR_ANTICIPOS),
    condonarAnticipos: permisos.has(PERMISO_CONDONAR_ANTICIPOS),
  };
};

export interface CasosDeUsoDeDescuentos {
  listar: ListarDescuentos;
  obtener: ObtenerDescuento;
  conceptosElegibles: ListarConceptosElegibles;
  crear: CrearDescuento;
  editar: EditarDescuento;
  terminar: TerminarDescuento;
  anular: AnularDescuento;
  anularCondonacion: AnularCondonacion;
  condonaciones: ListarCondonaciones;
  anticipo: RegistrarAnticipo;
  plan: PlanDelAnticipo;
  pagarAnticipo: PagarAnticipo;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class DescuentosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDescuentos) {}

  listar = (solicitud: FastifyRequest<{ Querystring: ConsultaDeDescuentos }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      filtro: solicitud.query,
      vista: vistaDeDescuentosDe(solicitud),
    });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDescuento }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      vista: vistaDeDescuentosDe(solicitud),
    });

  conceptosElegibles = (solicitud: FastifyRequest) =>
    this.casosDeUso.conceptosElegibles.ejecutar(operadorDe(solicitud));

  crear = async (solicitud: FastifyRequest<{ Body: DescuentoSolicitado }>, respuesta: FastifyReply) => {
    const creado = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });
    return respuesta.status(201).send(creado);
  };

  editar = (solicitud: FastifyRequest<{ Params: ParamsDescuento; Body: EdicionDeDescuentoSolicitada }>) =>
    this.casosDeUso.editar.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      solicitud: solicitud.body,
      motivo: solicitud.body.motivo,
      vista: vistaDeDescuentosDe(solicitud),
    });

  terminar = (solicitud: FastifyRequest<{ Params: ParamsDescuento; Body: TerminacionDeDescuentoSolicitada }>) =>
    this.casosDeUso.terminar.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      ...solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });

  anular = (solicitud: FastifyRequest<{ Params: ParamsDescuento; Body: AnulacionDeDescuentoSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      ...solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });

  condonaciones = (solicitud: FastifyRequest<{ Params: ParamsDescuento }>) =>
    this.casosDeUso.condonaciones.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      vista: vistaDeDescuentosDe(solicitud),
    });

  anularCondonacion = (solicitud: FastifyRequest<{ Params: ParamsDeCondonacion; Body: MotivoDeDescuentoSolicitado }>) =>
    this.casosDeUso.anularCondonacion.ejecutar(operadorDe(solicitud), {
      ...solicitud.params,
      motivo: solicitud.body.motivo,
      vista: vistaDeDescuentosDe(solicitud),
    });

  anticipo = async (solicitud: FastifyRequest<{ Body: AnticipoSolicitado }>, respuesta: FastifyReply) => {
    const resultado = await this.casosDeUso.anticipo.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });
    return respuesta.status(201).send(resultado);
  };

  /** La vista previa del plan la pide quien registra el anticipo; la ruta ya exige `planilla.anticipos.pagar`. */
  plan = (solicitud: FastifyRequest<{ Body: PlanDeAnticipoSolicitado }>) =>
    this.casosDeUso.plan.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDeDescuentosDe(solicitud),
    });

  pagarAnticipo = (solicitud: FastifyRequest<{ Params: ParamsDescuento; Body: PagoDeAnticipoSolicitado }>) =>
    this.casosDeUso.pagarAnticipo.ejecutar(operadorDe(solicitud), {
      descuentoId: solicitud.params.descuentoId,
      pago: solicitud.body,
      claveDeIdempotencia: solicitud.body.claveDeIdempotencia,
      vista: vistaDeDescuentosDe(solicitud),
    });
}
