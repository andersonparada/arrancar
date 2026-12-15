import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarAsuetoDeEmpresa } from '../aplicacion/casos-uso/asuetos-de-empresa/actualizar-asueto-de-empresa.js';
import type { EliminarAsuetoDeEmpresa } from '../aplicacion/casos-uso/asuetos-de-empresa/eliminar-asueto-de-empresa.js';
import type { CrearAsuetoDeEmpresa } from '../aplicacion/casos-uso/asuetos-de-empresa/crear-asueto-de-empresa.js';
import type { ListarAsuetosDeEmpresa } from '../aplicacion/casos-uso/asuetos-de-empresa/listar-asuetos-de-empresa.js';
import type { ObtenerAsuetoDeEmpresa } from '../aplicacion/casos-uso/asuetos-de-empresa/obtener-asueto-de-empresa.js';
import type { AsuetoDeEmpresaSolicitado, ParamsAsuetoDeEmpresa } from './asuetos-de-empresa.esquemas-http.js';

export interface CasosDeUsoDeAsuetosDeEmpresa {
  listar: ListarAsuetosDeEmpresa;
  obtener: ObtenerAsuetoDeEmpresa;
  crear: CrearAsuetoDeEmpresa;
  actualizar: ActualizarAsuetoDeEmpresa;
  eliminar: EliminarAsuetoDeEmpresa;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class AsuetosDeEmpresaControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeAsuetosDeEmpresa) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsAsuetoDeEmpresa }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.asuetoDeEmpresaId);

  crear = async (solicitud: FastifyRequest<{ Body: AsuetoDeEmpresaSolicitado }>, respuesta: FastifyReply) => {
    const asuetoDeEmpresa = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(asuetoDeEmpresa);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsAsuetoDeEmpresa; Body: AsuetoDeEmpresaSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      asuetoDeEmpresaId: solicitud.params.asuetoDeEmpresaId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsAsuetoDeEmpresa }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.asuetoDeEmpresaId);
    return respuesta.status(204).send();
  };
}
