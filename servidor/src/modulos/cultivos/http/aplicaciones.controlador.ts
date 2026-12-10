import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularAplicacion } from '../aplicacion/casos-uso/aplicaciones/anular-aplicacion.js';
import type { ListarAplicaciones } from '../aplicacion/casos-uso/aplicaciones/listar-aplicaciones.js';
import type { ObtenerAplicacion } from '../aplicacion/casos-uso/aplicaciones/obtener-aplicacion.js';
import type { RegistrarAplicacion } from '../aplicacion/casos-uso/aplicaciones/registrar-aplicacion.js';
import type { VistaDeAplicaciones } from '../aplicacion/dto/aplicacion.dto.js';
import type {
  AnulacionDeAplicacionSolicitada,
  AplicacionSolicitada,
  FiltrosDeAplicacionesSolicitados,
  ParamsAplicacion,
} from './aplicaciones.esquemas-http.js';
import { PERMISO_VER_COSTOS } from './vista-de-costos.js';

export interface CasosDeUsoDeAplicaciones {
  listar: ListarAplicaciones;
  obtener: ObtenerAplicacion;
  registrar: RegistrarAplicacion;
  anular: AnularAplicacion;
}

/** Sin `cultivos.costos.ver` la aplicación sale sin dinero. */
const vistaDe = (solicitud: FastifyRequest): VistaDeAplicaciones => ({
  verCostos: contextoDe(solicitud).permisos.has(PERMISO_VER_COSTOS),
});

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class AplicacionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeAplicaciones) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeAplicacionesSolicitados }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), { filtros: solicitud.query, vista: vistaDe(solicitud) });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsAplicacion }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      aplicacionId: solicitud.params.aplicacionId,
      vista: vistaDe(solicitud),
    });

  registrar = async (solicitud: FastifyRequest<{ Body: AplicacionSolicitada }>, respuesta: FastifyReply) => {
    const aplicacion = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDe(solicitud),
    });
    return respuesta.status(201).send(aplicacion);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsAplicacion; Body: AnulacionDeAplicacionSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      aplicacionId: solicitud.params.aplicacionId,
      motivo: solicitud.body.motivo,
      vista: vistaDe(solicitud),
    });
}
