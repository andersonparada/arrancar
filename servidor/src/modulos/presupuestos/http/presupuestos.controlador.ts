import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import { enviarExcel } from './enviar-excel.js';
import type { ActualizarPresupuesto } from '../aplicacion/casos-uso/presupuestos/actualizar-presupuesto.js';
import type { CrearPresupuesto } from '../aplicacion/casos-uso/presupuestos/crear-presupuesto.js';
import type { EliminarPresupuesto } from '../aplicacion/casos-uso/presupuestos/eliminar-presupuesto.js';
import type { ListarPresupuestos } from '../aplicacion/casos-uso/presupuestos/listar-presupuestos.js';
import type { ObtenerPresupuesto } from '../aplicacion/casos-uso/presupuestos/obtener-presupuesto.js';
import type { AprobarPresupuesto } from '../aplicacion/casos-uso/presupuestos/aprobar-presupuesto.js';
import type { CambiarPrincipal } from '../aplicacion/casos-uso/presupuestos/cambiar-principal.js';
import type { ConsultarContraReal } from '../aplicacion/casos-uso/presupuestos/consultar-contra-real.js';
import type { ExportarContraReal } from '../aplicacion/casos-uso/presupuestos/exportar-contra-real.js';
import type { CopiarPresupuesto } from '../aplicacion/casos-uso/presupuestos/copiar-presupuesto.js';
import type {
  AprobacionSolicitada,
  CopiaSolicitada,
  PrincipalSolicitado,
  PresupuestoSolicitado,
  ParamsPresupuesto,
} from './presupuestos.esquemas-http.js';

export interface CasosDeUsoDePresupuestos {
  listar: ListarPresupuestos;
  obtener: ObtenerPresupuesto;
  crear: CrearPresupuesto;
  actualizar: ActualizarPresupuesto;
  eliminar: EliminarPresupuesto;
  aprobar: AprobarPresupuesto;
  principal: CambiarPrincipal;
  copiar: CopiarPresupuesto;
  contraReal: ConsultarContraReal;
  exportarContraReal: ExportarContraReal;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class PresupuestosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDePresupuestos) {}

  listar = (solicitud: FastifyRequest) => this.casosDeUso.listar.ejecutar(operadorDe(solicitud));

  obtener = (solicitud: FastifyRequest<{ Params: ParamsPresupuesto }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.presupuestoId);

  contraReal = (solicitud: FastifyRequest<{ Params: ParamsPresupuesto }>) =>
    this.casosDeUso.contraReal.ejecutar(operadorDe(solicitud), {
      presupuestoId: solicitud.params.presupuestoId,
      permisos: contextoDe(solicitud).permisos,
    });

  exportarContraReal = async (solicitud: FastifyRequest<{ Params: ParamsPresupuesto }>, respuesta: FastifyReply) => {
    const excel = await this.casosDeUso.exportarContraReal.ejecutar(operadorDe(solicitud), {
      presupuestoId: solicitud.params.presupuestoId,
      permisos: contextoDe(solicitud).permisos,
    });
    return enviarExcel(respuesta, 'presupuestado-y-gastado', excel);
  };

  crear = async (solicitud: FastifyRequest<{ Body: PresupuestoSolicitado }>, respuesta: FastifyReply) => {
    const presupuesto = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(presupuesto);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsPresupuesto; Body: PresupuestoSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      presupuestoId: solicitud.params.presupuestoId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsPresupuesto }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.presupuestoId);
    return respuesta.status(204).send();
  };

  aprobar = (solicitud: FastifyRequest<{ Params: ParamsPresupuesto; Body: AprobacionSolicitada }>) =>
    this.casosDeUso.aprobar.ejecutar(operadorDe(solicitud), {
      presupuestoId: solicitud.params.presupuestoId,
      esPrincipal: solicitud.body.esPrincipal,
    });

  principal = (solicitud: FastifyRequest<{ Params: ParamsPresupuesto; Body: PrincipalSolicitado }>) =>
    this.casosDeUso.principal.ejecutar(operadorDe(solicitud), {
      presupuestoId: solicitud.params.presupuestoId,
      ...solicitud.body,
    });

  copiar = async (
    solicitud: FastifyRequest<{ Params: ParamsPresupuesto; Body: CopiaSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const copia = await this.casosDeUso.copiar.ejecutar(operadorDe(solicitud), {
      presupuestoId: solicitud.params.presupuestoId,
      solicitud: solicitud.body,
    });
    return respuesta.status(201).send(copia);
  };
}
