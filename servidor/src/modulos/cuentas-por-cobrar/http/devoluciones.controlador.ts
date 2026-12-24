import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularDevolucion } from '../aplicacion/casos-uso/devoluciones/anular-devolucion.js';
import type {
  ListarDevoluciones,
  ObtenerDevolucion,
  ObtenerMediosDeDevolucion,
} from '../aplicacion/casos-uso/devoluciones/leer-devoluciones.js';
import type {
  ArchivarHojaFirmada,
  EmitirConstanciaDeDevolucion,
} from '../aplicacion/casos-uso/devoluciones/papeles-de-la-devolucion.js';
import type { RegistrarDevolucion } from '../aplicacion/casos-uso/devoluciones/registrar-devolucion.js';
import type {
  HojaArchivadaSolicitada,
  ListarDevolucionesSolicitado,
  MotivoSolicitado,
  ParamsDeId,
  RegistrarDevolucionSolicitada,
} from './saldos.esquemas-http.js';

export interface CasosDeUsoDeDevoluciones {
  listar: ListarDevoluciones;
  obtener: ObtenerDevolucion;
  medios: ObtenerMediosDeDevolucion;
  registrar: RegistrarDevolucion;
  anular: AnularDevolucion;
  constancia: EmitirConstanciaDeDevolucion;
  archivarHoja: ArchivarHojaFirmada;
}

export class DevolucionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDevoluciones) {}

  listar = (solicitud: FastifyRequest<{ Querystring: ListarDevolucionesSolicitado }>) => {
    const { pagina, limite, ...filtro } = solicitud.query;
    return this.casosDeUso.listar.ejecutar(operadorDe(solicitud), { filtro, paginacion: { pagina, limite } });
  };

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDeId }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.id);

  medios = (solicitud: FastifyRequest) => this.casosDeUso.medios.ejecutar(operadorDe(solicitud));

  registrar = async (solicitud: FastifyRequest<{ Body: RegistrarDevolucionSolicitada }>, respuesta: FastifyReply) => {
    const devolucion = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.code(201).send(devolucion);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsDeId; Body: MotivoSolicitado }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      id: solicitud.params.id,
      motivo: solicitud.body.motivo,
    });

  constancia = (solicitud: FastifyRequest<{ Params: ParamsDeId }>, respuesta: FastifyReply) => {
    respuesta.header('Cache-Control', 'private, no-store');
    return this.casosDeUso.constancia.ejecutar(operadorDe(solicitud), solicitud.params.id);
  };

  archivarHoja = (solicitud: FastifyRequest<{ Params: ParamsDeId; Body: HojaArchivadaSolicitada }>) =>
    this.casosDeUso.archivarHoja.ejecutar(operadorDe(solicitud), {
      id: solicitud.params.id,
      archivada: solicitud.body.archivada,
    });
}
