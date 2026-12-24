import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarConcepto } from '../aplicacion/casos-uso/conceptos/actualizar-concepto.js';
import type { EliminarConcepto } from '../aplicacion/casos-uso/conceptos/eliminar-concepto.js';
import type { ConceptosQuePidenTercero } from '../aplicacion/casos-uso/conceptos/conceptos-que-piden-tercero.js';
import type { CrearConcepto } from '../aplicacion/casos-uso/conceptos/crear-concepto.js';
import type { ListarConceptos } from '../aplicacion/casos-uso/conceptos/listar-conceptos.js';
import type { ObtenerConcepto } from '../aplicacion/casos-uso/conceptos/obtener-concepto.js';
import type { ConceptoSolicitado, EliminacionDeConcepto, ParamsConcepto } from './conceptos.esquemas-http.js';

export interface CasosDeUsoDeConceptos {
  listar: ListarConceptos;
  quePidenTercero: ConceptosQuePidenTercero;
  obtener: ObtenerConcepto;
  crear: CrearConcepto;
  actualizar: ActualizarConcepto;
  eliminar: EliminarConcepto;
}

/** Decidir qué conceptos piden aprobación exige, además de editar, poder aprobar solicitudes (Q-A9). */
const puedeAprobar = (solicitud: FastifyRequest) => ({
  puedeAprobar: contextoDe(solicitud).permisos.has('bancos.solicitudes.aprobar'),
});

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class ConceptosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeConceptos) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  quePidenTercero = (solicitud: FastifyRequest) => this.casosDeUso.quePidenTercero.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsConcepto }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.conceptoId);

  crear = async (solicitud: FastifyRequest<{ Body: ConceptoSolicitado }>, respuesta: FastifyReply) => {
    const concepto = await this.casosDeUso.crear.ejecutar(
      operadorDe(solicitud),
      solicitud.body,
      puedeAprobar(solicitud),
    );
    return respuesta.status(201).send(concepto);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsConcepto; Body: ConceptoSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(
      operadorDe(solicitud),
      { conceptoId: solicitud.params.conceptoId, solicitud: solicitud.body },
      puedeAprobar(solicitud),
    );

  eliminar = async (
    solicitud: FastifyRequest<{ Params: ParamsConcepto; Body: EliminacionDeConcepto }>,
    respuesta: FastifyReply,
  ) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), {
      conceptoId: solicitud.params.conceptoId,
      motivo: solicitud.body.motivo,
    });
    return respuesta.status(204).send();
  };
}
