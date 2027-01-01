import type { FastifyReply, FastifyRequest } from 'fastify';
import { leerDocumentoDeSolicitud } from '../../core/archivos/http/leer-documento.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { RecalcularMerma } from '../aplicacion/casos-uso/ajustes/recalcular-merma.js';
import type { AprobarAjuste } from '../aplicacion/casos-uso/ajustes/aprobar-ajuste.js';
import type { ListarAjustes, ObtenerAjuste } from '../aplicacion/casos-uso/ajustes/obtener-y-listar-ajustes.js';
import type { RechazarAjuste, AnularAjuste } from '../aplicacion/casos-uso/ajustes/rechazar-y-anular-ajuste.js';
import type { ConsultarReferenciaDeCosto } from '../aplicacion/casos-uso/ajustes/referencia-de-costo.js';
import type { RegistrarAjuste } from '../aplicacion/casos-uso/ajustes/registrar-ajuste.js';
import type {
  AbrirSoporteDeAjuste,
  SoporteAbierto,
  SubirSoporteDeAjuste,
} from '../aplicacion/casos-uso/ajustes/soportes-de-ajuste.js';
import type {
  AjusteSolicitado,
  AprobacionSolicitada,
  FiltrosDeAjustesSolicitados,
  MotivoDeAjusteSolicitado,
  ParamsAjuste,
  ParamsLineaDeAjuste,
  ReferenciaDeCostoSolicitada,
} from './ajustes.esquemas-http.js';
import { vistaDe, vistaDelAjusteDe } from './vista-de-la-solicitud.js';

export interface CasosDeUsoDeAjustes {
  registrar: RegistrarAjuste;
  aprobar: AprobarAjuste;
  recalcularMerma: RecalcularMerma;
  rechazar: RechazarAjuste;
  anular: AnularAjuste;
  listar: ListarAjustes;
  obtener: ObtenerAjuste;
  subirSoporte: SubirSoporteDeAjuste;
  abrirSoporte: AbrirSoporteDeAjuste;
  referenciaDeCosto: ConsultarReferenciaDeCosto;
}

/** El soporte se muestra en el navegador, sin guardarse en caché y con un nombre que arma el servidor. */
function enviarSoporte(respuesta: FastifyReply, archivo: SoporteAbierto) {
  return respuesta
    .header('Content-Type', archivo.tipoMime)
    .header('Content-Disposition', `inline; filename="${archivo.nombre}"`)
    .header('Cache-Control', 'private, no-store')
    .send(archivo.contenido);
}

/** Traduce las peticiones HTTP de los ajustes a casos de uso; no contiene reglas de negocio. */
export class AjustesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeAjustes) {}

  registrar = async (solicitud: FastifyRequest<{ Body: AjusteSolicitado }>, respuesta: FastifyReply) => {
    const ajuste = await this.casosDeUso.registrar.ejecutar(
      operadorDe(solicitud),
      solicitud.body,
      vistaDelAjusteDe(solicitud),
    );
    return respuesta.status(201).send(ajuste);
  };

  referenciaDeCosto = (solicitud: FastifyRequest<{ Querystring: ReferenciaDeCostoSolicitada }>) =>
    this.casosDeUso.referenciaDeCosto.ejecutar(operadorDe(solicitud), solicitud.query);

  aprobar = (solicitud: FastifyRequest<{ Params: ParamsAjuste; Body: AprobacionSolicitada }>) =>
    this.casosDeUso.aprobar.ejecutar(
      operadorDe(solicitud),
      { ajusteId: solicitud.params.ajusteId, motivo: solicitud.body?.motivo ?? undefined },
      vistaDe(solicitud),
    );

  recalcularMerma = (solicitud: FastifyRequest<{ Params: ParamsAjuste }>) =>
    this.casosDeUso.recalcularMerma.ejecutar(operadorDe(solicitud), solicitud.params.ajusteId, vistaDe(solicitud));

  rechazar = (solicitud: FastifyRequest<{ Params: ParamsAjuste; Body: MotivoDeAjusteSolicitado }>) =>
    this.casosDeUso.rechazar.ejecutar(
      operadorDe(solicitud),
      { ajusteId: solicitud.params.ajusteId, motivo: solicitud.body.motivo },
      vistaDe(solicitud),
    );

  anular = (solicitud: FastifyRequest<{ Params: ParamsAjuste; Body: MotivoDeAjusteSolicitado }>) =>
    this.casosDeUso.anular.ejecutar(
      operadorDe(solicitud),
      { ajusteId: solicitud.params.ajusteId, motivo: solicitud.body.motivo },
      vistaDe(solicitud),
    );

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeAjustesSolicitados }>) => {
    const { desde, hasta, ...resto } = solicitud.query;
    const filtros = { ...resto, desde: desde ?? undefined, hasta: hasta ?? undefined };
    return this.casosDeUso.listar.ejecutar(operadorDe(solicitud), filtros, vistaDe(solicitud));
  };

  obtener = (solicitud: FastifyRequest<{ Params: ParamsAjuste }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.ajusteId, vistaDe(solicitud));

  subirSoporte = async (solicitud: FastifyRequest<{ Params: ParamsLineaDeAjuste }>) => {
    const { contenido, nombre } = await leerDocumentoDeSolicitud(solicitud);
    const { ajusteId, lineaId } = solicitud.params;
    return this.casosDeUso.subirSoporte.ejecutar(
      operadorDe(solicitud),
      { ajusteId, lineaId, contenido, nombre },
      vistaDe(solicitud),
    );
  };

  abrirSoporte = async (solicitud: FastifyRequest<{ Params: ParamsLineaDeAjuste }>, respuesta: FastifyReply) =>
    enviarSoporte(respuesta, await this.casosDeUso.abrirSoporte.ejecutar(operadorDe(solicitud), solicitud.params));
}
