import type { FastifyReply, FastifyRequest } from 'fastify';
import { leerDocumentoDeSolicitud } from '../../core/archivos/http/leer-documento.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularCompensacion } from '../aplicacion/casos-uso/compensaciones/anular-compensacion.js';
import type {
  AbrirArchivoDeCompensacion,
  AdjuntarArchivoDeCompensacion,
} from '../aplicacion/casos-uso/compensaciones/archivo-de-compensacion.js';
import type {
  ListarCompensaciones,
  ObtenerCompensacion,
} from '../aplicacion/casos-uso/compensaciones/leer-compensaciones.js';
import type { ProponerCompensacion } from '../aplicacion/casos-uso/compensaciones/proponer-compensacion.js';
import type { RegistrarCompensacion } from '../aplicacion/casos-uso/compensaciones/registrar-compensacion.js';
import type {
  AnularCompensacionSolicitada,
  ListarCompensacionesSolicitado,
  ParamsDeCompensacion,
  PropuestaDeCompensacionSolicitada,
  RegistrarCompensacionSolicitada,
} from './compensaciones.esquemas-http.js';

export interface CasosDeUsoDeCompensaciones {
  listar: ListarCompensaciones;
  obtener: ObtenerCompensacion;
  proponer: ProponerCompensacion;
  registrar: RegistrarCompensacion;
  anular: AnularCompensacion;
  adjuntar: AdjuntarArchivoDeCompensacion;
  abrirArchivo: AbrirArchivoDeCompensacion;
}

export class CompensacionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCompensaciones) {}

  listar = (solicitud: FastifyRequest<{ Querystring: ListarCompensacionesSolicitado }>) => {
    const { pagina, limite, ...filtro } = solicitud.query;
    return this.casosDeUso.listar.ejecutar(operadorDe(solicitud), { filtro, paginacion: { pagina, limite } });
  };

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDeCompensacion }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.id);

  proponer = (solicitud: FastifyRequest<{ Querystring: PropuestaDeCompensacionSolicitada }>) =>
    this.casosDeUso.proponer.ejecutar(operadorDe(solicitud), solicitud.query);

  registrar = async (solicitud: FastifyRequest<{ Body: RegistrarCompensacionSolicitada }>, respuesta: FastifyReply) => {
    const compensacion = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.code(201).send(compensacion);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsDeCompensacion; Body: AnularCompensacionSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), { id: solicitud.params.id, ...solicitud.body });

  adjuntar = async (solicitud: FastifyRequest<{ Params: ParamsDeCompensacion }>) => {
    const archivo = await leerDocumentoDeSolicitud(solicitud);
    return this.casosDeUso.adjuntar.ejecutar(operadorDe(solicitud), { id: solicitud.params.id, ...archivo });
  };

  /** El archivo se muestra en el navegador, sin guardarse en caché y con un nombre que arma el servidor. */
  abrirArchivo = async (solicitud: FastifyRequest<{ Params: ParamsDeCompensacion }>, respuesta: FastifyReply) => {
    const archivo = await this.casosDeUso.abrirArchivo.ejecutar(operadorDe(solicitud), solicitud.params.id);
    return respuesta
      .header('Content-Type', archivo.tipoMime)
      .header('Content-Disposition', `inline; filename="${archivo.nombre}"`)
      .header('Cache-Control', 'private, no-store')
      .send(archivo.contenido);
  };
}
