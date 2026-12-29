import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { RegistrarFacturaDeRecibo } from '../aplicacion/casos-uso/respaldo/registrar-factura-de-recibo.js';
import type { ParamsDeDocumento } from './documentos.bajas.esquemas-http.js';
import type { EnsayoDeFactura, FacturaDeReciboEnviada } from './respaldo.esquemas-http.js';

type Solicitud = FastifyRequest<{
  Params: ParamsDeDocumento;
  Querystring: EnsayoDeFactura;
  Body: FacturaDeReciboEnviada;
}>;

/** Traduce la petición HTTP al caso de uso; no contiene reglas de negocio. */
export class RespaldoControlador {
  constructor(private readonly registrar: RegistrarFacturaDeRecibo) {}

  anotar = (solicitud: Solicitud) =>
    this.registrar.ejecutar(operadorDe(solicitud), {
      reciboId: solicitud.params.documentoId,
      factura: solicitud.body,
      ensayo: solicitud.query.ensayo === 'true',
    });
}
