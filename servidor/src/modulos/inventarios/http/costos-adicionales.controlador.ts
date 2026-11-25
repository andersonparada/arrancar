import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularDocumento } from '../aplicacion/casos-uso/movimientos/anular-documento.js';
import type { RegistrarCostoAdicional } from '../aplicacion/casos-uso/costos-adicionales/registrar-costo-adicional.js';
import type { CostoAdicionalSolicitado } from './costos-adicionales.esquemas-http.js';
import type { AnulacionSolicitada, ParamsDocumento } from './movimientos.esquemas-http.js';
import { vistaDe } from './vista-de-la-solicitud.js';

export interface CasosDeUsoDeCostosAdicionales {
  registrar: RegistrarCostoAdicional;
  anular: AnularDocumento;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class CostosAdicionalesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCostosAdicionales) {}

  registrar = async (solicitud: FastifyRequest<{ Body: CostoAdicionalSolicitado }>, respuesta: FastifyReply) => {
    const documento = await this.casosDeUso.registrar.ejecutar(
      operadorDe(solicitud),
      solicitud.body,
      vistaDe(solicitud),
    );
    return respuesta.status(201).send(documento);
  };

  anular = (solicitud: FastifyRequest<{ Params: ParamsDocumento; Body: AnulacionSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(
      operadorDe(solicitud),
      { documentoId: solicitud.params.documentoId, motivo: solicitud.body.motivo },
      vistaDe(solicitud),
    );
}
