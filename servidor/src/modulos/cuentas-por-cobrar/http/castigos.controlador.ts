import type { FastifyReply, FastifyRequest } from 'fastify';
import { leerDocumentoDeSolicitud } from '../../core/archivos/http/leer-documento.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularCastigo } from '../aplicacion/casos-uso/castigos/anular-castigo.js';
import type { AnularRecuperacion } from '../aplicacion/casos-uso/castigos/anular-recuperacion.js';
import type {
  AbrirArchivoDeCastigo,
  AdjuntarArchivoDeCastigo,
} from '../aplicacion/casos-uso/castigos/archivo-del-castigo.js';
import type { ListarCastigos, ObtenerCastigo } from '../aplicacion/casos-uso/castigos/leer-castigos.js';
import type { ProponerCastigo } from '../aplicacion/casos-uso/castigos/proponer-castigo.js';
import type { RegistrarCastigo } from '../aplicacion/casos-uso/castigos/registrar-castigo.js';
import type { RegistrarRecuperacion } from '../aplicacion/casos-uso/castigos/registrar-recuperacion.js';
import type {
  ListarCastigosSolicitado,
  MotivoDeAnulacionSolicitado,
  ParamsDeCastigo,
  PropuestaDeCastigoSolicitada,
  RegistrarCastigoSolicitado,
  RegistrarRecuperacionSolicitada,
} from './castigos.esquemas-http.js';

export interface CasosDeUsoDeCastigos {
  listar: ListarCastigos;
  obtener: ObtenerCastigo;
  proponer: ProponerCastigo;
  registrar: RegistrarCastigo;
  anular: AnularCastigo;
  recuperar: RegistrarRecuperacion;
  anularRecuperacion: AnularRecuperacion;
  adjuntar: AdjuntarArchivoDeCastigo;
  abrirArchivo: AbrirArchivoDeCastigo;
}

type ConMotivo = FastifyRequest<{ Params: ParamsDeCastigo; Body: MotivoDeAnulacionSolicitado }>;

export class CastigosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCastigos) {}

  listar = (solicitud: FastifyRequest<{ Querystring: ListarCastigosSolicitado }>) => {
    const { pagina, limite, ...filtro } = solicitud.query;
    return this.casosDeUso.listar.ejecutar(operadorDe(solicitud), { filtro, paginacion: { pagina, limite } });
  };

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDeCastigo }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.id);

  proponer = (solicitud: FastifyRequest<{ Querystring: PropuestaDeCastigoSolicitada }>) =>
    this.casosDeUso.proponer.ejecutar(operadorDe(solicitud), solicitud.query);

  registrar = async (solicitud: FastifyRequest<{ Body: RegistrarCastigoSolicitado }>, respuesta: FastifyReply) => {
    const castigo = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.code(201).send(castigo);
  };

  anular = (solicitud: ConMotivo) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), { id: solicitud.params.id, ...solicitud.body });

  recuperar = async (
    solicitud: FastifyRequest<{ Params: ParamsDeCastigo; Body: RegistrarRecuperacionSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const pedido = { castigoId: solicitud.params.id, ...solicitud.body };
    const castigo = await this.casosDeUso.recuperar.ejecutar(operadorDe(solicitud), pedido);
    return respuesta.code(201).send(castigo);
  };

  anularRecuperacion = (solicitud: ConMotivo) => {
    const pedido = { id: solicitud.params.id, ...solicitud.body };
    return this.casosDeUso.anularRecuperacion.ejecutar(operadorDe(solicitud), pedido);
  };

  adjuntar = async (solicitud: FastifyRequest<{ Params: ParamsDeCastigo }>) => {
    const archivo = await leerDocumentoDeSolicitud(solicitud);
    const pedido = { castigoId: solicitud.params.id, ...archivo };
    return this.casosDeUso.adjuntar.ejecutar(operadorDe(solicitud), pedido);
  };

  /** El archivo se muestra en el navegador, sin guardarse en caché y con un nombre que arma el servidor. */
  abrirArchivo = async (solicitud: FastifyRequest<{ Params: ParamsDeCastigo }>, respuesta: FastifyReply) => {
    const archivo = await this.casosDeUso.abrirArchivo.ejecutar(operadorDe(solicitud), solicitud.params.id);
    return respuesta
      .header('Content-Type', archivo.tipoMime)
      .header('Content-Disposition', `inline; filename="${archivo.nombre}"`)
      .header('Cache-Control', 'private, no-store')
      .send(archivo.contenido);
  };
}
