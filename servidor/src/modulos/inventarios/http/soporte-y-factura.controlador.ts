import type { FastifyReply, FastifyRequest } from 'fastify';
import { leerDocumentoDeSolicitud } from '../../core/archivos/http/leer-documento.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CompletarSoporteDeAjuste } from '../aplicacion/casos-uso/soporte-y-factura/completar-soporte-de-ajuste.js';
import type { AnotarSoportePorAprobar } from '../aplicacion/casos-uso/soporte-y-factura/anotar-soporte-por-aprobar.js';
import type { CorregirLineaDeAjuste } from '../aplicacion/casos-uso/soporte-y-factura/corregir-linea-de-ajuste.js';
import type { CorregirSoporteDeFaltante } from '../aplicacion/casos-uso/soporte-y-factura/corregir-soporte-de-faltante.js';
import type { DejarFaltanteSinSoporte } from '../aplicacion/casos-uso/soporte-y-factura/dejar-faltante-sin-soporte.js';
import type { GuardarArchivoDeSoporte } from '../aplicacion/casos-uso/soporte-y-factura/guardar-archivo-de-soporte.js';
import type { AnotarFacturaDeFaltantes } from '../aplicacion/casos-uso/soporte-y-factura/anotar-factura-de-faltantes.js';
import type { IndicarQueNoSeFactura } from '../aplicacion/casos-uso/soporte-y-factura/indicar-que-no-se-factura.js';
import type { ConsultarDebitoFiscal } from '../aplicacion/casos-uso/soporte-y-factura/consultar-debito-fiscal.js';
import type { ParamsAjuste, ParamsLineaDeAjuste } from './ajustes.esquemas-http.js';
import type {
  CorreccionDeLineaSolicitada,
  SoportePorAprobarSolicitado,
  CorregirSoporteSolicitado,
  DebitoFiscalSolicitado,
  DejarSinSoporteSolicitado,
  FacturaSolicitada,
  SinFacturaSolicitada,
  SoportePosteriorEnCuerpo,
  SoportePosteriorSolicitado,
} from './soporte-y-factura.esquemas-http.js';
import { vistaDe } from './vista-de-la-solicitud.js';

export interface CasosDeUsoDeSoporteYFactura {
  completar: CompletarSoporteDeAjuste;
  debitoFiscal: ConsultarDebitoFiscal;
  guardarArchivo: GuardarArchivoDeSoporte;
  corregirSoporte: CorregirSoporteDeFaltante;
  dejarSinSoporte: DejarFaltanteSinSoporte;
  anotarFactura: AnotarFacturaDeFaltantes;
  noSeFactura: IndicarQueNoSeFactura;
  corregirLinea: CorregirLineaDeAjuste;
  anotarSoporte: AnotarSoportePorAprobar;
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

  guardarArchivo = async (solicitud: FastifyRequest<{ Params: ParamsAjuste }>, respuesta: FastifyReply) => {
    const archivo = await leerDocumentoDeSolicitud(solicitud);
    const pedido = { ajusteId: solicitud.params.ajusteId, ...archivo };
    return respuesta.status(201).send(await this.casosDeUso.guardarArchivo.ejecutar(operadorDe(solicitud), pedido));
  };

  corregirSoporte = (solicitud: DeLaLinea<{ Body: CorregirSoporteSolicitado }>) =>
    this.casosDeUso.corregirSoporte.ejecutar(
      operadorDe(solicitud),
      { ...solicitud.params, ...solicitud.body },
      vistaDe(solicitud),
    );

  dejarSinSoporte = (solicitud: DeLaLinea<{ Body: DejarSinSoporteSolicitado }>) =>
    this.casosDeUso.dejarSinSoporte.ejecutar(
      operadorDe(solicitud),
      { ...solicitud.params, ...solicitud.body },
      vistaDe(solicitud),
    );

  anotarFactura = (solicitud: FastifyRequest<{ Params: ParamsAjuste; Body: FacturaSolicitada }>) =>
    this.casosDeUso.anotarFactura.ejecutar(
      operadorDe(solicitud),
      { ...solicitud.params, ...solicitud.body },
      vistaDe(solicitud),
    );

  noSeFactura = (solicitud: FastifyRequest<{ Params: ParamsAjuste; Body: SinFacturaSolicitada }>) =>
    this.casosDeUso.noSeFactura.ejecutar(
      operadorDe(solicitud),
      { ...solicitud.params, ...solicitud.body },
      vistaDe(solicitud),
    );

  corregirLinea = (solicitud: DeLaLinea<{ Body: CorreccionDeLineaSolicitada }>) =>
    this.casosDeUso.corregirLinea.ejecutar(
      operadorDe(solicitud),
      { ...solicitud.params, ...solicitud.body },
      vistaDe(solicitud),
    );

  anotarSoporte = (solicitud: DeLaLinea<{ Body: SoportePorAprobarSolicitado }>) =>
    this.casosDeUso.anotarSoporte.ejecutar(
      operadorDe(solicitud),
      { ...solicitud.params, ...solicitud.body },
      vistaDe(solicitud),
    );
}
