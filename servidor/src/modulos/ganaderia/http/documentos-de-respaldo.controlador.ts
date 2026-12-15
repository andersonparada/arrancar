import type { FastifyReply, FastifyRequest } from 'fastify';
import { leerDocumentoDeSolicitud } from '../../core/archivos/http/leer-documento.js';
import { enviarDocumento } from '../../core/compartido/http/enviar-documento.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type {
  AgregarDocumentoDeRespaldo,
  ListarDocumentosDeRespaldo,
  QuitarDocumentoDeRespaldo,
} from '../aplicacion/casos-uso/documentos/documentos-de-respaldo.js';
import type {
  AbrirArchivoDeDocumento,
  SubirArchivoDeDocumento,
} from '../aplicacion/casos-uso/documentos/archivo-del-documento.js';
import type { DuenoDeDocumento } from '../dominio/documento-de-respaldo.js';
import type { DocumentoDeRespaldoSolicitado } from './bajas.esquemas-http.js';

export interface CasosDeUsoDeDocumentos {
  listar: ListarDocumentosDeRespaldo;
  agregar: AgregarDocumentoDeRespaldo;
  quitar: QuitarDocumentoDeRespaldo;
  subirArchivo: SubirArchivoDeDocumento;
  abrirArchivo: AbrirArchivoDeDocumento;
}

type Dueno = DuenoDeDocumento['tipo'];

/** El dueño sale del tipo de la ruta y del primer parámetro de ella (`bajaId`, `compraId`, `ventaId`, `trasladoId`). */
const duenoDe = (tipo: Dueno, solicitud: FastifyRequest): DuenoDeDocumento => ({
  tipo,
  id: (solicitud.params as Record<string, string>)[`${tipo}Id`] as string,
});

/** Traduce las peticiones HTTP a casos de uso; sirve a todos los dueños de documentos de respaldo. */
export class DocumentosDeRespaldoControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDocumentos) {}

  listar = (tipo: Dueno) => (solicitud: FastifyRequest) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), duenoDe(tipo, solicitud));

  agregar = (tipo: Dueno) => async (solicitud: FastifyRequest, respuesta: FastifyReply) => {
    const documento = await this.casosDeUso.agregar.ejecutar(operadorDe(solicitud), {
      dueno: duenoDe(tipo, solicitud),
      solicitud: solicitud.body as DocumentoDeRespaldoSolicitado,
    });
    return respuesta.status(201).send(documento);
  };

  quitar = (tipo: Dueno) => async (solicitud: FastifyRequest, respuesta: FastifyReply) => {
    const { documentoId } = solicitud.params as { documentoId: string };
    await this.casosDeUso.quitar.ejecutar(operadorDe(solicitud), { dueno: duenoDe(tipo, solicitud), documentoId });
    return respuesta.status(204).send();
  };

  subirArchivo = (tipo: Dueno) => async (solicitud: FastifyRequest) => {
    const { contenido, nombre } = await leerDocumentoDeSolicitud(solicitud);
    const { documentoId } = solicitud.params as { documentoId: string };
    return this.casosDeUso.subirArchivo.ejecutar(operadorDe(solicitud), {
      dueno: duenoDe(tipo, solicitud),
      documentoId,
      contenido,
      nombre,
    });
  };

  abrirArchivo = (tipo: Dueno) => async (solicitud: FastifyRequest, respuesta: FastifyReply) => {
    const { documentoId } = solicitud.params as { documentoId: string };
    const archivo = await this.casosDeUso.abrirArchivo.ejecutar(operadorDe(solicitud), {
      dueno: duenoDe(tipo, solicitud),
      documentoId,
    });
    return enviarDocumento(respuesta, archivo);
  };
}
