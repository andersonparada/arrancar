import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ConsultarOrigenes } from '../aplicacion/casos-uso/origenes/consultar-origenes.js';
import type { GuardarOrigenes } from '../aplicacion/casos-uso/origenes/guardar-origenes.js';
import type { ListarOrigenesDisponibles } from '../aplicacion/casos-uso/origenes/listar-origenes-disponibles.js';
import type { OrigenesSolicitados } from './origenes.esquemas-http.js';
import type { ParamsRubro } from './rubros.esquemas-http.js';

export interface CasosDeUsoDeOrigenes {
  consultar: ConsultarOrigenes;
  disponibles: ListarOrigenesDisponibles;
  guardar: GuardarOrigenes;
}

export class OrigenesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeOrigenes) {}

  disponibles = (solicitud: FastifyRequest) => this.casosDeUso.disponibles.ejecutar(operadorDe(solicitud));

  consultar = (solicitud: FastifyRequest<{ Params: ParamsRubro }>) =>
    this.casosDeUso.consultar.ejecutar(operadorDe(solicitud), solicitud.params.rubroId);

  guardar = (solicitud: FastifyRequest<{ Params: ParamsRubro; Body: OrigenesSolicitados }>) =>
    this.casosDeUso.guardar.ejecutar(operadorDe(solicitud), {
      rubroId: solicitud.params.rubroId,
      solicitud: solicitud.body,
    });
}
