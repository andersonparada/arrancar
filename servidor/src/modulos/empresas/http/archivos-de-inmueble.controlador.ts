import type { FastifyReply, FastifyRequest } from 'fastify';
import { leerDocumentoDeSolicitud } from '../../core/archivos/http/leer-documento.js';
import { enviarDocumento } from '../../core/compartido/http/enviar-documento.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type {
  AbrirDocumentoDeValor,
  SubirDocumentoDeValor,
} from '../aplicacion/casos-uso/inmuebles/valores/documento-de-valor.js';
import type {
  AbrirEscrituraDeInmueble,
  SubirEscrituraDeInmueble,
} from '../aplicacion/casos-uso/inmuebles/escritura/escritura-de-inmueble.js';
import type { ParamsInmueble } from './inmuebles.esquemas-http.js';
import type { ParamsValorDeInmueble } from './valores-de-inmueble.esquemas-http.js';

export interface CasosDeUsoDeArchivosDeInmueble {
  subirEscritura: SubirEscrituraDeInmueble;
  abrirEscritura: AbrirEscrituraDeInmueble;
  subirDocumentoDeValor: SubirDocumentoDeValor;
  abrirDocumentoDeValor: AbrirDocumentoDeValor;
}

/** Traduce las peticiones HTTP de la escritura y del documento de los valores a casos de uso. */
export class ArchivosDeInmuebleControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeArchivosDeInmueble) {}

  subirEscritura = async (solicitud: FastifyRequest<{ Params: ParamsInmueble }>) => {
    const { contenido, nombre } = await leerDocumentoDeSolicitud(solicitud);
    return this.casosDeUso.subirEscritura.ejecutar(operadorDe(solicitud), {
      inmuebleId: solicitud.params.inmuebleId,
      contenido,
      nombre,
    });
  };

  abrirEscritura = async (solicitud: FastifyRequest<{ Params: ParamsInmueble }>, respuesta: FastifyReply) =>
    enviarDocumento(
      respuesta,
      await this.casosDeUso.abrirEscritura.ejecutar(operadorDe(solicitud), solicitud.params.inmuebleId),
    );

  subirDocumentoDeValor = async (solicitud: FastifyRequest<{ Params: ParamsValorDeInmueble }>) => {
    const { contenido, nombre } = await leerDocumentoDeSolicitud(solicitud);
    return this.casosDeUso.subirDocumentoDeValor.ejecutar(operadorDe(solicitud), {
      ...solicitud.params,
      contenido,
      nombre,
    });
  };

  abrirDocumentoDeValor = async (
    solicitud: FastifyRequest<{ Params: ParamsValorDeInmueble }>,
    respuesta: FastifyReply,
  ) =>
    enviarDocumento(
      respuesta,
      await this.casosDeUso.abrirDocumentoDeValor.ejecutar(operadorDe(solicitud), solicitud.params),
    );
}
