import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AprobarSolicitud } from '../aplicacion/casos-uso/solicitudes/aprobar-solicitud.js';
import type { CancelarSolicitud } from '../aplicacion/casos-uso/solicitudes/cancelar-solicitud.js';
import type { Quien } from '../aplicacion/casos-uso/solicitudes/ficha-de-solicitud.js';
import type { ListarSolicitudes } from '../aplicacion/casos-uso/solicitudes/listar-solicitudes.js';
import type { ObtenerSolicitud } from '../aplicacion/casos-uso/solicitudes/obtener-solicitud.js';
import type { RechazarSolicitud } from '../aplicacion/casos-uso/solicitudes/rechazar-solicitud.js';
import type { RegistrarReferenciaDeEjecucion } from '../aplicacion/casos-uso/solicitudes/registrar-referencia-de-ejecucion.js';
import type { ReporteDeSolicitudes } from '../aplicacion/casos-uso/solicitudes/reporte-de-solicitudes.js';
import type { SolicitarMovimiento } from '../aplicacion/casos-uso/solicitudes/solicitar-movimiento.js';
import type { UltimosCambiosDeControles } from '../aplicacion/casos-uso/solicitudes/ultimos-cambios-de-controles.js';
import type { SolicitudSolicitada } from './solicitudes.esquemas-http.js';
import type {
  CriteriosDelReporteDeSolicitudes,
  SolicitudesDeLaBandeja,
} from './solicitudes-resolucion.esquemas-http.js';

export interface CasosDeUsoDeSolicitudes {
  solicitar: SolicitarMovimiento;
  obtener: ObtenerSolicitud;
  listar: ListarSolicitudes;
  aprobar: AprobarSolicitud;
  rechazar: RechazarSolicitud;
  cancelar: CancelarSolicitud;
  referencia: RegistrarReferenciaDeEjecucion;
  reporte: ReporteDeSolicitudes;
  cambiosDeControles: UltimosCambiosDeControles;
}

type ConId<Extra = object> = FastifyRequest<{ Params: { id: string }; Body: Extra }>;

/** Quién pide y qué permisos trae su sesión: el caso de uso calcula con ellos lo que puede hacer con cada solicitud. */
function quienPide(solicitud: FastifyRequest): Quien {
  const permisos = contextoDe(solicitud).permisos;
  return { operador: operadorDe(solicitud), puede: (permiso) => permisos.has(permiso) };
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class SolicitudesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeSolicitudes) {}

  solicitar = async (solicitud: FastifyRequest<{ Body: SolicitudSolicitada }>, respuesta: FastifyReply) => {
    const creada = await this.casosDeUso.solicitar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(creada);
  };

  listar = (solicitud: FastifyRequest<{ Querystring: SolicitudesDeLaBandeja }>) =>
    this.casosDeUso.listar.ejecutar(quienPide(solicitud), solicitud.query);

  obtener = (solicitud: ConId) =>
    this.casosDeUso.obtener.ejecutar({ ...quienPide(solicitud), solicitudId: solicitud.params.id });

  aprobar = (solicitud: ConId) =>
    this.casosDeUso.aprobar.ejecutar({ ...quienPide(solicitud), solicitudId: solicitud.params.id });

  rechazar = (solicitud: ConId<{ motivo: string }>) =>
    this.casosDeUso.rechazar.ejecutar({
      ...quienPide(solicitud),
      solicitudId: solicitud.params.id,
      motivo: solicitud.body.motivo,
    });

  cancelar = (solicitud: ConId<{ motivo: string }>) =>
    this.casosDeUso.cancelar.ejecutar({
      ...quienPide(solicitud),
      solicitudId: solicitud.params.id,
      motivo: solicitud.body.motivo,
    });

  referencia = (solicitud: ConId<{ referencia: string }>) =>
    this.casosDeUso.referencia.ejecutar({
      ...quienPide(solicitud),
      solicitudId: solicitud.params.id,
      referencia: solicitud.body.referencia,
    });

  cambiosDeControles = (solicitud: FastifyRequest) =>
    this.casosDeUso.cambiosDeControles.ejecutar(operadorDe(solicitud));

  reporte = (solicitud: FastifyRequest<{ Querystring: CriteriosDelReporteDeSolicitudes }>) =>
    this.casosDeUso.reporte.ejecutar(operadorDe(solicitud), solicitud.query);
}
