import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarConceptoDeCaja } from '../aplicacion/casos-uso/conceptos-de-caja/actualizar-concepto-de-caja.js';
import type { EliminarConceptoDeCaja } from '../aplicacion/casos-uso/conceptos-de-caja/eliminar-concepto-de-caja.js';
import type { CrearConceptoDeCaja } from '../aplicacion/casos-uso/conceptos-de-caja/crear-concepto-de-caja.js';
import type { ListarConceptosDeCaja } from '../aplicacion/casos-uso/conceptos-de-caja/listar-conceptos-de-caja.js';
import type { ObtenerConceptoDeCaja } from '../aplicacion/casos-uso/conceptos-de-caja/obtener-concepto-de-caja.js';
import type { ConceptoDeCajaSolicitado, ParamsConceptoDeCaja } from './conceptos-de-caja.esquemas-http.js';

export interface CasosDeUsoDeConceptosDeCaja {
  listar: ListarConceptosDeCaja;
  obtener: ObtenerConceptoDeCaja;
  crear: CrearConceptoDeCaja;
  actualizar: ActualizarConceptoDeCaja;
  eliminar: EliminarConceptoDeCaja;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class ConceptosDeCajaControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeConceptosDeCaja) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsConceptoDeCaja }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.conceptoDeCajaId);

  crear = async (solicitud: FastifyRequest<{ Body: ConceptoDeCajaSolicitado }>, respuesta: FastifyReply) => {
    const conceptoDeCaja = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(conceptoDeCaja);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsConceptoDeCaja; Body: ConceptoDeCajaSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      conceptoDeCajaId: solicitud.params.conceptoDeCajaId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsConceptoDeCaja }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.conceptoDeCajaId);
    return respuesta.status(204).send();
  };
}
