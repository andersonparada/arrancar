import type { FastifyReply, FastifyRequest } from 'fastify';
import { leerDocumentoDeSolicitud } from '../../core/archivos/http/leer-documento.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AbrirRespaldoDePartida } from '../aplicacion/casos-uso/partidas/abrir-respaldo-de-partida.js';
import type { AnularPartida } from '../aplicacion/casos-uso/partidas/anular-partida.js';
import type { AprobarPartida } from '../aplicacion/casos-uso/partidas/aprobar-partida.js';
import type { ListarPartidas, ObtenerPartida } from '../aplicacion/casos-uso/partidas/consultar-partidas.js';
import type { ContabilizarPartida } from '../aplicacion/casos-uso/partidas/contabilizar-partida.js';
import type { CrearPartida } from '../aplicacion/casos-uso/partidas/crear-partida.js';
import type { DevolverPartida } from '../aplicacion/casos-uso/partidas/devolver-partida.js';
import type { EditarBorrador } from '../aplicacion/casos-uso/partidas/editar-borrador.js';
import type { EliminarBorrador } from '../aplicacion/casos-uso/partidas/eliminar-borrador.js';
import type { EnviarAAprobar } from '../aplicacion/casos-uso/partidas/enviar-a-aprobar.js';
import type { ReversarPartida } from '../aplicacion/casos-uso/partidas/reversar-partida.js';
import type { SubirRespaldoDePartida } from '../aplicacion/casos-uso/partidas/subir-respaldo-de-partida.js';
import type { PermisosDePartida, SolicitudDePartida } from '../aplicacion/dto/partida.dto.js';
import type {
  AnulacionDePartidaSolicitada,
  FiltroDePartidasSolicitado,
  ParamsDePartida,
  PartidaSolicitada,
  ReversaDePartidaSolicitada,
} from './partidas.esquemas-http.js';

export interface CasosDeUsoDePartidas {
  listar: ListarPartidas;
  obtener: ObtenerPartida;
  crear: CrearPartida;
  editar: EditarBorrador;
  eliminar: EliminarBorrador;
  enviar: EnviarAAprobar;
  aprobar: AprobarPartida;
  devolver: DevolverPartida;
  contabilizar: ContabilizarPartida;
  anular: AnularPartida;
  reversar: ReversarPartida;
  subirRespaldo: SubirRespaldoDePartida;
  abrirRespaldo: AbrirRespaldoDePartida;
}

type ConParams = FastifyRequest<{ Params: ParamsDePartida }>;

/** Los permisos especiales de quien opera: los casos de uso deciden con ellos, no con el rol. */
function permisosDe(solicitud: FastifyRequest): PermisosDePartida {
  const permisos = solicitud.contexto?.permisos;
  return {
    enCuentasDeControl: permisos?.has('contabilidad.partidas.en-cuentas-de-control') ?? false,
    aprobarPropias: permisos?.has('contabilidad.partidas.aprobar-propias') ?? false,
  };
}

/** Traduce las peticiones HTTP de las partidas a casos de uso; no contiene reglas de negocio. */
export class PartidasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDePartidas) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDePartidasSolicitado }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: ConParams) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.partidaId);

  crear = async (solicitud: FastifyRequest<{ Body: PartidaSolicitada }>, respuesta: FastifyReply) => {
    const partida = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body as SolicitudDePartida,
      permisos: permisosDe(solicitud),
    });
    return respuesta.status(201).send(partida);
  };

  editar = (solicitud: FastifyRequest<{ Params: ParamsDePartida; Body: PartidaSolicitada }>) =>
    this.casosDeUso.editar.ejecutar(operadorDe(solicitud), solicitud.params.partidaId, {
      solicitud: solicitud.body as SolicitudDePartida,
      permisos: permisosDe(solicitud),
    });

  eliminar = async (solicitud: ConParams, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.partidaId);
    return respuesta.status(204).send();
  };

  enviar = (solicitud: ConParams) => this.casosDeUso.enviar.ejecutar(operadorDe(solicitud), solicitud.params.partidaId);

  aprobar = (solicitud: ConParams) =>
    this.casosDeUso.aprobar.ejecutar(operadorDe(solicitud), solicitud.params.partidaId, permisosDe(solicitud));

  devolver = (solicitud: ConParams) =>
    this.casosDeUso.devolver.ejecutar(operadorDe(solicitud), solicitud.params.partidaId);

  contabilizar = (solicitud: ConParams) =>
    this.casosDeUso.contabilizar.ejecutar(operadorDe(solicitud), solicitud.params.partidaId, permisosDe(solicitud));

  anular = (solicitud: FastifyRequest<{ Params: ParamsDePartida; Body: AnulacionDePartidaSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), solicitud.params.partidaId, {
      motivo: solicitud.body.motivo,
      permisos: permisosDe(solicitud),
    });

  reversar = (solicitud: FastifyRequest<{ Params: ParamsDePartida; Body: ReversaDePartidaSolicitada }>) =>
    this.casosDeUso.reversar.ejecutar(operadorDe(solicitud), solicitud.params.partidaId, {
      ...solicitud.body,
      permisos: permisosDe(solicitud),
    });

  subirRespaldo = async (solicitud: ConParams) => {
    const { contenido, nombre } = await leerDocumentoDeSolicitud(solicitud);
    return this.casosDeUso.subirRespaldo.ejecutar(operadorDe(solicitud), {
      partidaId: solicitud.params.partidaId,
      contenido,
      nombre,
    });
  };

  /** El respaldo se muestra en el navegador, sin guardarse en caché. */
  abrirRespaldo = async (solicitud: ConParams, respuesta: FastifyReply) => {
    const archivo = await this.casosDeUso.abrirRespaldo.ejecutar(operadorDe(solicitud), solicitud.params.partidaId);
    return respuesta
      .header('Content-Type', archivo.tipoMime)
      .header('Content-Disposition', 'inline')
      .header('Cache-Control', 'private, no-store')
      .send(archivo.contenido);
  };
}
