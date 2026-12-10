import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularDocumento } from '../aplicacion/casos-uso/movimientos/anular-documento.js';
import type { RegistrarDevolucionDeObra } from '../aplicacion/casos-uso/movimientos/registrar-devolucion-de-obra.js';
import type { DevolucionDeObraSolicitada } from './devoluciones-de-obra.esquemas-http.js';
import type { AnulacionSolicitada, ParamsDocumento } from './movimientos.esquemas-http.js';
import { vistaDe } from './vista-de-la-solicitud.js';

export interface CasosDeUsoDeDevolucionesDeObra {
  registrar: RegistrarDevolucionDeObra;
  anular: AnularDocumento;
}

/** Traduce las peticiones HTTP de las devoluciones de obra a casos de uso; no contiene reglas de negocio. */
export class DevolucionesDeObraControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDevolucionesDeObra) {}

  registrar = async (solicitud: FastifyRequest<{ Body: DevolucionDeObraSolicitada }>, respuesta: FastifyReply) => {
    const { renglones, ...resto } = solicitud.body;
    const documento = await this.casosDeUso.registrar.ejecutar(
      operadorDe(solicitud),
      {
        ...resto,
        observaciones: resto.observaciones ?? null,
        renglones: renglones.map((renglon) => ({ ...renglon, unidadId: renglon.unidadId ?? null })),
      },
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
