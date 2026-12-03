import type { FastifyReply, FastifyRequest } from 'fastify';
import { leerDocumentoDeSolicitud } from '../../core/archivos/http/leer-documento.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type {
  AbrirComprobanteDeMovimiento,
  SubirComprobanteDeMovimiento,
} from '../aplicacion/casos-uso/movimientos/comprobante-de-movimiento.js';
import type { ParamsMovimiento } from './movimientos.esquemas-http.js';

export interface CasosDeUsoDeComprobantes {
  subir: SubirComprobanteDeMovimiento;
  abrir: AbrirComprobanteDeMovimiento;
}

/** Traduce las peticiones HTTP de los comprobantes de los movimientos a casos de uso; no contiene reglas de negocio. */
export class ComprobantesDeMovimientosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeComprobantes) {}

  subir = async (solicitud: FastifyRequest, respuesta: FastifyReply) => {
    const archivo = await leerDocumentoDeSolicitud(solicitud);
    const subido = await this.casosDeUso.subir.ejecutar(operadorDe(solicitud), archivo);
    return respuesta.status(201).send(subido);
  };

  /** El archivo se muestra en el navegador, sin guardarse en caché y con un nombre que arma el servidor. */
  abrir = async (solicitud: FastifyRequest<{ Params: ParamsMovimiento }>, respuesta: FastifyReply) => {
    const archivo = await this.casosDeUso.abrir.ejecutar(operadorDe(solicitud), solicitud.params.movimientoId);
    return respuesta
      .header('Content-Type', archivo.tipoMime)
      .header('Content-Disposition', `inline; filename="${archivo.nombre}"`)
      .header('Cache-Control', 'private, no-store')
      .send(archivo.contenido);
  };
}
