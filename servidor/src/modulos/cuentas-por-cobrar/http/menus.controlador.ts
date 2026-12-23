import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ActualizarMenu } from '../aplicacion/casos-uso/menus/actualizar-menu.js';
import type { CrearMenu } from '../aplicacion/casos-uso/menus/crear-menu.js';
import type { EliminarMenu } from '../aplicacion/casos-uso/menus/eliminar-menu.js';
import type { ListarProductosDelMenu } from '../aplicacion/casos-uso/menus/listar-productos-del-menu.js';
import type { ListarMenus } from '../aplicacion/casos-uso/menus/listar-menus.js';
import type { ObtenerMenu } from '../aplicacion/casos-uso/menus/obtener-menu.js';
import type { ConsultaDeMenus, MenuSolicitado, ParamsMenu } from './menus.esquemas-http.js';

export interface CasosDeUsoDeMenus {
  listar: ListarMenus;
  productos: ListarProductosDelMenu;
  obtener: ObtenerMenu;
  crear: CrearMenu;
  actualizar: ActualizarMenu;
  eliminar: EliminarMenu;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class MenusControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeMenus) {}

  listar = (solicitud: FastifyRequest<{ Querystring: ConsultaDeMenus }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query.fecha ?? null);

  productos = (solicitud: FastifyRequest) => this.casosDeUso.productos.ejecutar(operadorDe(solicitud), undefined);

  obtener = (solicitud: FastifyRequest<{ Params: ParamsMenu }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.menuId);

  crear = async (solicitud: FastifyRequest<{ Body: MenuSolicitado }>, respuesta: FastifyReply) => {
    const menu = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(menu);
  };

  actualizar = (solicitud: FastifyRequest<{ Params: ParamsMenu; Body: MenuSolicitado }>) =>
    this.casosDeUso.actualizar.ejecutar(operadorDe(solicitud), {
      menuId: solicitud.params.menuId,
      solicitud: solicitud.body,
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsMenu }>, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.menuId);
    return respuesta.status(204).send();
  };
}
