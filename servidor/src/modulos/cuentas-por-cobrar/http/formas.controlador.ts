import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarForma } from '../aplicacion/casos-uso/formas/actualizar-forma.js';
import type { CrearForma } from '../aplicacion/casos-uso/formas/crear-forma.js';
import type { EliminarForma } from '../aplicacion/casos-uso/formas/eliminar-forma.js';
import type { ListarFormas } from '../aplicacion/casos-uso/formas/listar-formas.js';
import type { ObtenerForma } from '../aplicacion/casos-uso/formas/obtener-forma.js';
import type { FormaNuevaSolicitada, FormaSolicitada, ParamsForma } from './formas.esquemas-http.js';

export interface CasosDeUsoDeFormas {
  listar: ListarFormas;
  obtener: ObtenerForma;
  crear: CrearForma;
  actualizar: ActualizarForma;
  eliminar: EliminarForma;
}

const PERMISO_DE_CONTROL = 'cuentas-por-cobrar.formas.configurar-control';

/** En una empresa inscrita, el caso de uso exige este permiso; aquí solo se lee de la sesión. */
const puedeConfigurarControl = (solicitud: FastifyRequest) => contextoDe(solicitud).permisos.has(PERMISO_DE_CONTROL);

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class FormasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeFormas) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsForma }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.formaId);

  crear = async (solicitud: FastifyRequest<{ Body: FormaNuevaSolicitada }>, respuesta: FastifyReply) => {
    const forma = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      puedeConfigurarControl: puedeConfigurarControl(solicitud),
    });
    return respuesta.status(201).send(forma);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsForma; Body: FormaSolicitada }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      formaId: solicitud.params.formaId,
      solicitud: solicitud.body,
      puedeConfigurarControl: puedeConfigurarControl(solicitud),
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsForma }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), {
      formaId: solicitud.params.formaId,
      puedeConfigurarControl: puedeConfigurarControl(solicitud),
    });
    return respuesta.status(204).send();
  };
}
