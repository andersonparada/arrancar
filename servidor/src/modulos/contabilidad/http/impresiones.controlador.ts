import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularImpresion } from '../aplicacion/casos-uso/impresion/anular-impresion.js';
import type { GuardarHabilitacion } from '../aplicacion/casos-uso/impresion/guardar-habilitacion.js';
import type { GenerarCopiaDeLibro } from '../aplicacion/casos-uso/impresion/generar-copia-de-libro.js';
import type { ImprimirLibroEnDefinitivo } from '../aplicacion/casos-uso/impresion/imprimir-libro-en-definitivo.js';
import type {
  AbrirDocumentoDeImpresion,
  ListarImpresiones,
  ObtenerFolios,
  ParteDeLaImpresion,
} from '../aplicacion/casos-uso/impresion/consultar-impresiones.js';
import type {
  AnulacionDeImpresionSolicitada,
  HabilitacionDeFoliosSolicitada,
  ImpresionEnDefinitivoSolicitada,
  ParamsDeImpresion,
  ParamsDeLibro,
  SolicitudDeLibroHttp,
} from './impresiones.esquemas-http.js';

export interface CasosDeUsoDeImpresiones {
  listar: ListarImpresiones;
  copia: GenerarCopiaDeLibro;
  imprimir: ImprimirLibroEnDefinitivo;
  abrir: AbrirDocumentoDeImpresion;
  anular: AnularImpresion;
  folios: ObtenerFolios;
  habilitar: GuardarHabilitacion;
}

const enviarPdf = (respuesta: FastifyReply, nombre: string, contenido: Buffer | NodeJS.ReadableStream) =>
  respuesta
    .header('Content-Type', 'application/pdf')
    .header('Content-Disposition', `inline; filename="${nombre}"`)
    .header('Cache-Control', 'private, no-store')
    .send(contenido);

/** Traduce las peticiones HTTP de la impresión de libros a casos de uso; no contiene reglas de negocio. */
export class ImpresionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeImpresiones) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  copia = async (solicitud: FastifyRequest<{ Querystring: SolicitudDeLibroHttp }>, respuesta: FastifyReply) => {
    const copia = await this.casosDeUso.copia.ejecutar(operadorDe(solicitud), solicitud.query);
    return enviarPdf(respuesta, copia.nombre, copia.contenido);
  };

  imprimir = async (solicitud: FastifyRequest<{ Body: ImpresionEnDefinitivoSolicitada }>, respuesta: FastifyReply) => {
    const { confirmaDiarioAntesDelCierre, ...libro } = solicitud.body;
    const resultado = await this.casosDeUso.imprimir.ejecutar(operadorDe(solicitud), libro, {
      confirmaDiarioAntesDelCierre,
    });
    return respuesta.status(201).send(resultado);
  };

  pdf = (solicitud: FastifyRequest<{ Params: ParamsDeImpresion }>, respuesta: FastifyReply) =>
    this.abrir(solicitud, respuesta, 'pdf');

  anexo = (solicitud: FastifyRequest<{ Params: ParamsDeImpresion }>, respuesta: FastifyReply) =>
    this.abrir(solicitud, respuesta, 'anexo');

  constancia = (solicitud: FastifyRequest<{ Params: ParamsDeImpresion }>, respuesta: FastifyReply) =>
    this.abrir(solicitud, respuesta, 'constancia');

  anular = (solicitud: FastifyRequest<{ Params: ParamsDeImpresion; Body: AnulacionDeImpresionSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), solicitud.params.impresionId, solicitud.body);

  folios = (solicitud: FastifyRequest<{ Params: ParamsDeLibro }>) =>
    this.casosDeUso.folios.ejecutar(operadorDe(solicitud), solicitud.params.libro);

  habilitar = (solicitud: FastifyRequest<{ Params: ParamsDeLibro; Body: HabilitacionDeFoliosSolicitada }>) =>
    this.casosDeUso.habilitar.ejecutar(operadorDe(solicitud), solicitud.params.libro, solicitud.body);

  private async abrir(
    solicitud: FastifyRequest<{ Params: ParamsDeImpresion }>,
    respuesta: FastifyReply,
    parte: ParteDeLaImpresion,
  ) {
    const documento = await this.casosDeUso.abrir.ejecutar(operadorDe(solicitud), {
      id: solicitud.params.impresionId,
      parte,
    });
    return enviarPdf(respuesta, documento.nombre, documento.contenido);
  }
}
