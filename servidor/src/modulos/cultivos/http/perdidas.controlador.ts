import type { FastifyReply, FastifyRequest } from 'fastify';
import { leerDocumentoDeSolicitud } from '../../core/archivos/http/leer-documento.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { enviarDocumento } from '../../core/compartido/http/enviar-documento.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type {
  AbrirActaDePerdida,
  AdjuntarPrimeraActaDePerdida,
  SubirActaDePerdida,
} from '../aplicacion/casos-uso/perdidas/acta-de-perdida.js';
import type { AnularPerdida } from '../aplicacion/casos-uso/perdidas/anular-perdida.js';
import type { ListarPerdidas } from '../aplicacion/casos-uso/perdidas/listar-perdidas.js';
import type { ObtenerPerdida } from '../aplicacion/casos-uso/perdidas/obtener-perdida.js';
import type { RegistrarPerdida } from '../aplicacion/casos-uso/perdidas/registrar-perdida.js';
import type { VistaDePerdidas } from '../aplicacion/dto/perdida.dto.js';
import type {
  AnulacionDePerdidaSolicitada,
  DeclaracionDeActaSolicitada,
  FiltrosDePerdidasSolicitados,
  ParamsPerdida,
  PerdidaSolicitada,
} from './perdidas.esquemas-http.js';
import { PERMISO_VER_COSTOS } from './vista-de-costos.js';

export interface CasosDeUsoDePerdidas {
  listar: ListarPerdidas;
  obtener: ObtenerPerdida;
  registrar: RegistrarPerdida;
  anular: AnularPerdida;
  adjuntarPrimeraActa: AdjuntarPrimeraActaDePerdida;
  subirActa: SubirActaDePerdida;
  abrirActa: AbrirActaDePerdida;
}

/** Sin `cultivos.costos.ver` la pérdida sale sin monto. */
const vistaDe = (solicitud: FastifyRequest): VistaDePerdidas => ({
  verCostos: contextoDe(solicitud).permisos.has(PERMISO_VER_COSTOS),
});

type SolicitudDeActa = FastifyRequest<{ Params: ParamsPerdida; Querystring: DeclaracionDeActaSolicitada }>;

/** El archivo del multipart, lo declarado en la consulta y quién mira. */
async function pedidoDeActa(solicitud: SolicitudDeActa) {
  const { contenido, nombre } = await leerDocumentoDeSolicitud(solicitud);
  return {
    ...{ contenido, nombre, declaracion: solicitud.query },
    perdidaId: solicitud.params.perdidaId,
    vista: vistaDe(solicitud),
  };
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class PerdidasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDePerdidas) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDePerdidasSolicitados }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), { filtros: solicitud.query, vista: vistaDe(solicitud) });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsPerdida }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      perdidaId: solicitud.params.perdidaId,
      vista: vistaDe(solicitud),
    });

  registrar = async (solicitud: FastifyRequest<{ Body: PerdidaSolicitada }>, respuesta: FastifyReply) => {
    const perdida = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDe(solicitud),
    });
    return respuesta.status(201).send(perdida);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsPerdida; Body: AnulacionDePerdidaSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      perdidaId: solicitud.params.perdidaId,
      motivo: solicitud.body.motivo,
      vista: vistaDe(solicitud),
    });

  adjuntarPrimeraActa = async (solicitud: SolicitudDeActa) =>
    this.casosDeUso.adjuntarPrimeraActa.ejecutar(operadorDe(solicitud), await pedidoDeActa(solicitud));

  subirActa = async (solicitud: SolicitudDeActa) =>
    this.casosDeUso.subirActa.ejecutar(operadorDe(solicitud), await pedidoDeActa(solicitud));

  abrirActa = async (solicitud: FastifyRequest<{ Params: ParamsPerdida }>, respuesta: FastifyReply) =>
    enviarDocumento(
      respuesta,
      await this.casosDeUso.abrirActa.ejecutar(operadorDe(solicitud), solicitud.params.perdidaId),
    );
}
