import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { InactivarPuesto, ReactivarPuesto } from '../aplicacion/casos-uso/puestos/cambiar-estado-de-puesto.js';
import type { CrearPuesto } from '../aplicacion/casos-uso/puestos/crear-puesto.js';
import type { EditarPuesto } from '../aplicacion/casos-uso/puestos/editar-puesto.js';
import type { EliminarPuesto } from '../aplicacion/casos-uso/puestos/eliminar-puesto.js';
import type { ListarPuestos } from '../aplicacion/casos-uso/puestos/listar-puestos.js';
import type { ObtenerPuesto } from '../aplicacion/casos-uso/puestos/obtener-puesto.js';
import type { ProponerPuesto } from '../aplicacion/casos-uso/puestos/proponer-puesto.js';
import type { VistaDelPuesto } from '../aplicacion/dto/puesto.dto.js';
import type { ConsultaDePropuesta, ParamsPuesto, PuestoSolicitado } from './puestos.esquemas-http.js';

/** Con este permiso se ven y se escriben los salarios, valores y cantidades; sin él salen en `null`. */
export const PERMISO_VER_MONTOS = 'planilla.montos.ver';

export interface CasosDeUsoDePuestos {
  listar: ListarPuestos;
  obtener: ObtenerPuesto;
  proponer: ProponerPuesto;
  crear: CrearPuesto;
  editar: EditarPuesto;
  inactivar: InactivarPuesto;
  reactivar: ReactivarPuesto;
  eliminar: EliminarPuesto;
}

/** Quién mira: si tiene `planilla.montos.ver`. */
const vistaDe = (solicitud: FastifyRequest): VistaDelPuesto => ({
  verMontos: contextoDe(solicitud).permisos.has(PERMISO_VER_MONTOS),
});

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class PuestosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDePuestos) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud), vistaDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsPuesto }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.puestoId, vistaDe(solicitud));

  proponer = (solicitud: FastifyRequest<{ Querystring: ConsultaDePropuesta }>) =>
    this.casosDeUso.proponer.ejecutar(operadorDe(solicitud), solicitud.query.tipoDePago);

  crear = async (solicitud: FastifyRequest<{ Body: PuestoSolicitado }>, respuesta: FastifyReply) => {
    const puesto = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body, vistaDe(solicitud));
    return respuesta.status(201).send(puesto);
  };

  editar = (solicitud: FastifyRequest<{ Params: ParamsPuesto; Body: PuestoSolicitado }>) =>
    this.casosDeUso.editar.ejecutar(operadorDe(solicitud), {
      puestoId: solicitud.params.puestoId,
      solicitud: solicitud.body,
      vista: vistaDe(solicitud),
    });

  inactivar = (solicitud: FastifyRequest<{ Params: ParamsPuesto }>) =>
    this.casosDeUso.inactivar.ejecutar(operadorDe(solicitud), {
      puestoId: solicitud.params.puestoId,
      vista: vistaDe(solicitud),
    });

  reactivar = (solicitud: FastifyRequest<{ Params: ParamsPuesto }>) =>
    this.casosDeUso.reactivar.ejecutar(operadorDe(solicitud), {
      puestoId: solicitud.params.puestoId,
      vista: vistaDe(solicitud),
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsPuesto }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.puestoId);
    return respuesta.status(204).send();
  };
}
