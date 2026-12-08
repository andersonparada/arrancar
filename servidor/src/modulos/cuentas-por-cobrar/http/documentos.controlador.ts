import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CambiarVencimiento } from '../aplicacion/casos-uso/documentos/cambiar-vencimiento.js';
import type { ListarDocumentos } from '../aplicacion/casos-uso/documentos/listar-documentos.js';
import type { ObtenerDocumento } from '../aplicacion/casos-uso/documentos/obtener-documento.js';
import type { RegistrarContrasenaDelCliente } from '../aplicacion/casos-uso/documentos/registrar-contrasena.js';
import type {
  CambioDeVencimientoSolicitado,
  ContrasenaSolicitada,
  FiltroDeDocumentosSolicitado,
  ParamsDeDocumento,
} from './documentos.esquemas-http.js';

export interface CasosDeUsoDeDocumentos {
  listar: ListarDocumentos;
  obtener: ObtenerDocumento;
  cambiarVencimiento: CambiarVencimiento;
  registrarContrasena: RegistrarContrasenaDelCliente;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class DocumentosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDocumentos) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeDocumentosSolicitado }>) => {
    const { pagina, limite, ...filtro } = solicitud.query;
    return this.casosDeUso.listar.ejecutar(operadorDe(solicitud), { filtro, paginacion: { pagina, limite } });
  };

  obtener = (solicitud: FastifyRequest<{ Params: ParamsDeDocumento }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.documentoId);

  cambiarVencimiento = (
    solicitud: FastifyRequest<{ Params: ParamsDeDocumento; Body: CambioDeVencimientoSolicitado }>,
  ) =>
    this.casosDeUso.cambiarVencimiento.ejecutar(operadorDe(solicitud), {
      id: solicitud.params.documentoId,
      vencimiento: solicitud.body.vencimiento,
    });

  registrarContrasena = (solicitud: FastifyRequest<{ Body: ContrasenaSolicitada }>) => {
    const { documentoIds, numero, fecha, fechaProbableDePago } = solicitud.body;
    return this.casosDeUso.registrarContrasena.ejecutar(operadorDe(solicitud), {
      documentoIds,
      contrasena: { numero, fecha, fechaProbableDePago },
    });
  };
}
