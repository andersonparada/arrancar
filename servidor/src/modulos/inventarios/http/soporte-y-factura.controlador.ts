import type { FastifyRequest } from 'fastify';
import { leerDocumentoDeSolicitud } from '../../core/archivos/http/leer-documento.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CompletarSoporteDeAjuste } from '../aplicacion/casos-uso/soporte-y-factura/completar-soporte-de-ajuste.js';
import type { ConsultarDebitoFiscal } from '../aplicacion/casos-uso/soporte-y-factura/consultar-debito-fiscal.js';
import type { ParamsLineaDeAjuste } from './ajustes.esquemas-http.js';
import type {
  DebitoFiscalSolicitado,
  SoportePosteriorEnCuerpo,
  SoportePosteriorSolicitado,
} from './soporte-y-factura.esquemas-http.js';
import { vistaDe } from './vista-de-la-solicitud.js';

export interface CasosDeUsoDeSoporteYFactura {
  completar: CompletarSoporteDeAjuste;
  debitoFiscal: ConsultarDebitoFiscal;
}

type DeLaLinea<Extra> = FastifyRequest<{ Params: ParamsLineaDeAjuste } & Extra>;

/** Traduce las peticiones HTTP del soporte y la factura del faltante a casos de uso. */
export class SoporteYFacturaControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeSoporteYFactura) {}

  completarConArchivo = async (solicitud: DeLaLinea<{ Querystring: SoportePosteriorSolicitado }>) => {
    const archivo = await leerDocumentoDeSolicitud(solicitud);
    const { soporteNumero, soporteFecha } = solicitud.query;
    return this.casosDeUso.completar.ejecutar(
      operadorDe(solicitud),
      { ...solicitud.params, soporteNumero, soporteFecha: soporteFecha ?? null, archivo },
      vistaDe(solicitud),
    );
  };

  completar = (solicitud: DeLaLinea<{ Body: SoportePosteriorEnCuerpo }>) =>
    this.casosDeUso.completar.ejecutar(
      operadorDe(solicitud),
      { ...solicitud.params, ...solicitud.body },
      vistaDe(solicitud),
    );

  debitoFiscal = (solicitud: FastifyRequest<{ Querystring: DebitoFiscalSolicitado }>) =>
    this.casosDeUso.debitoFiscal.ejecutar(operadorDe(solicitud), solicitud.query.fecha);
}
