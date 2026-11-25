import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnotarFelDeSalidaEspecial } from '../aplicacion/casos-uso/movimientos/anotar-fel-de-salida-especial.js';
import type { AnularDocumento } from '../aplicacion/casos-uso/movimientos/anular-documento.js';
import type { RegistrarSalidaEspecial } from '../aplicacion/casos-uso/movimientos/registrar-salida-especial.js';
import type { AnulacionSolicitada, ParamsDocumento } from './movimientos.esquemas-http.js';
import type { FelSolicitada, SalidaEspecialSolicitada } from './salidas-especiales.esquemas-http.js';
import { vistaDe } from './vista-de-la-solicitud.js';

export interface CasosDeUsoDeSalidasEspeciales {
  registrar: RegistrarSalidaEspecial;
  anotarFel: AnotarFelDeSalidaEspecial;
  anular: AnularDocumento;
}

/** Traduce las peticiones HTTP de las salidas especiales a casos de uso; no contiene reglas de negocio. */
export class SalidasEspecialesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeSalidasEspeciales) {}

  registrar = async (solicitud: FastifyRequest<{ Body: SalidaEspecialSolicitada }>, respuesta: FastifyReply) => {
    const documento = await this.casosDeUso.registrar.ejecutar(
      operadorDe(solicitud),
      solicitud.body,
      vistaDe(solicitud),
    );
    return respuesta.status(201).send(documento);
  };

  anotarFel = (solicitud: FastifyRequest<{ Params: ParamsDocumento; Body: FelSolicitada }>) =>
    this.casosDeUso.anotarFel.ejecutar(
      operadorDe(solicitud),
      { documentoId: solicitud.params.documentoId, ...solicitud.body },
      vistaDe(solicitud),
    );

  anular = (solicitud: FastifyRequest<{ Params: ParamsDocumento; Body: AnulacionSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(
      operadorDe(solicitud),
      { documentoId: solicitud.params.documentoId, motivo: solicitud.body.motivo },
      vistaDe(solicitud),
    );
}
