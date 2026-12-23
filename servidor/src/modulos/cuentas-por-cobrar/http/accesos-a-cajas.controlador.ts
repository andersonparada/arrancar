import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import { operadorParaAsignar } from '../../core/compartido/http/operador-para-asignar.js';
import type { ListarCajasParaAsignar } from '../aplicacion/casos-uso/accesos-a-cajas/listar-cajas-para-asignar.js';
import type { ListarUsuariosDeCaja } from '../aplicacion/casos-uso/accesos-a-cajas/listar-usuarios-de-caja.js';
import type { ListarUsuariosParaAccesos } from '../aplicacion/casos-uso/accesos-a-cajas/listar-usuarios-para-accesos.js';
import type { ObtenerAvisosDeAccesos } from '../aplicacion/casos-uso/accesos-a-cajas/obtener-avisos-de-accesos.js';
import type { ObtenerAccesosDeUsuario } from '../aplicacion/casos-uso/accesos-a-cajas/obtener-accesos-de-usuario.js';
import type { ReemplazarAccesosDeUsuario } from '../aplicacion/casos-uso/accesos-a-cajas/reemplazar-accesos-de-usuario.js';
import type { AccesosDeUsuarioSolicitado, ParamsUsuarioDeAccesos } from './accesos-a-cajas.esquemas-http.js';
import type { ParamsCaja } from './cajas.esquemas-http.js';

export interface CasosDeUsoDeAccesos {
  listarCajas: ListarCajasParaAsignar;
  listarUsuarios: ListarUsuariosParaAccesos;
  obtenerAccesos: ObtenerAccesosDeUsuario;
  reemplazarAccesos: ReemplazarAccesosDeUsuario;
  listarUsuariosDeCaja: ListarUsuariosDeCaja;
  avisos: ObtenerAvisosDeAccesos;
}

const RECURSO = 'cuentas-por-cobrar.cajas';
const paraAsignar = (solicitud: FastifyRequest) => operadorParaAsignar(solicitud, RECURSO);

/** Traduce las peticiones de la ventana de accesos; solo estas usan el operador «para asignar». */
export class AccesosACajasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeAccesos) {}

  listarCajas = (solicitud: FastifyRequest) => this.casosDeUso.listarCajas.ejecutar(paraAsignar(solicitud));

  listarUsuarios = (solicitud: FastifyRequest) => this.casosDeUso.listarUsuarios.ejecutar(paraAsignar(solicitud));

  obtenerAccesos = (solicitud: FastifyRequest<{ Params: ParamsUsuarioDeAccesos }>) =>
    this.casosDeUso.obtenerAccesos.ejecutar(paraAsignar(solicitud), solicitud.params.usuarioId);

  avisos = (solicitud: FastifyRequest<{ Params: ParamsUsuarioDeAccesos }>) =>
    this.casosDeUso.avisos.ejecutar(paraAsignar(solicitud), solicitud.params.usuarioId);

  reemplazarAccesos = async (
    solicitud: FastifyRequest<{ Params: ParamsUsuarioDeAccesos; Body: AccesosDeUsuarioSolicitado }>,
  ) => ({
    cajaIds: await this.casosDeUso.reemplazarAccesos.ejecutar(paraAsignar(solicitud), {
      usuarioId: solicitud.params.usuarioId,
      cajaIds: solicitud.body.cajaIds,
    }),
  });

  /** Para la ficha: con el operador normal, así solo se abre para cajas que el usuario ve. */
  usuariosDeCaja = (solicitud: FastifyRequest<{ Params: ParamsCaja }>) =>
    this.casosDeUso.listarUsuariosDeCaja.ejecutar(operadorDe(solicitud), solicitud.params.cajaId);
}
