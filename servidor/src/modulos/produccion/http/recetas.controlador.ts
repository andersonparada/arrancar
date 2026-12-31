import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CambiarFormaDeReceta } from '../aplicacion/casos-uso/recetas/cambiar-forma-de-receta.js';
import type { CambiarEstadoDeReceta } from '../aplicacion/casos-uso/recetas/cambiar-estado-de-receta.js';
import type { ListarRecetas, ObtenerReceta } from '../aplicacion/casos-uso/recetas/consultar-recetas.js';
import type { ConsultarPreparados } from '../aplicacion/casos-uso/recetas/consultar-preparados.js';
import type { CrearReceta } from '../aplicacion/casos-uso/recetas/crear-receta.js';
import type { EliminarReceta } from '../aplicacion/casos-uso/recetas/eliminar-receta.js';
import type { GuardarBorrador } from '../aplicacion/casos-uso/recetas/guardar-borrador.js';
import type { PublicarVersion } from '../aplicacion/casos-uso/recetas/publicar-version.js';
import type {
  FiltrosDeRecetasSolicitados,
  ParamsReceta,
  PublicacionSolicitada,
  RecetaSolicitada,
} from './recetas.esquemas-http.js';
import { vistaDe } from './vista-de-costos.js';

export interface CasosDeUsoDeRecetas {
  listar: ListarRecetas;
  obtener: ObtenerReceta;
  preparados: ConsultarPreparados;
  crear: CrearReceta;
  guardarBorrador: GuardarBorrador;
  publicar: PublicarVersion;
  cambiarEstado: CambiarEstadoDeReceta;
  cambiarForma: CambiarFormaDeReceta;
  eliminar: EliminarReceta;
}

type ConId = FastifyRequest<{ Params: ParamsReceta }>;

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class RecetasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeRecetas) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeRecetasSolicitados }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.query);

  obtener = (solicitud: ConId) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), {
      recetaId: solicitud.params.recetaId,
      vista: vistaDe(solicitud),
    });

  preparados = (solicitud: ConId) =>
    this.casosDeUso.preparados.ejecutar(operadorDe(solicitud), {
      recetaId: solicitud.params.recetaId,
      vista: vistaDe(solicitud),
    });

  crear = async (solicitud: FastifyRequest<{ Body: RecetaSolicitada }>, respuesta: FastifyReply) => {
    const receta = await this.casosDeUso.crear.ejecutar(operadorDe(solicitud), {
      solicitud: solicitud.body,
      vista: vistaDe(solicitud),
    });
    return respuesta.status(201).send(receta);
  };

  guardarBorrador = (solicitud: FastifyRequest<{ Params: ParamsReceta; Body: RecetaSolicitada }>) =>
    this.casosDeUso.guardarBorrador.ejecutar(operadorDe(solicitud), {
      recetaId: solicitud.params.recetaId,
      solicitud: solicitud.body,
      vista: vistaDe(solicitud),
    });

  publicar = (solicitud: FastifyRequest<{ Params: ParamsReceta; Body: PublicacionSolicitada }>) =>
    this.casosDeUso.publicar.ejecutar(operadorDe(solicitud), {
      recetaId: solicitud.params.recetaId,
      vigenteDesde: solicitud.body.vigenteDesde,
      vista: vistaDe(solicitud),
      puedeEditarProductos: contextoDe(solicitud).permisos.has('cuentas-por-cobrar.productos.editar'),
    });

  cambiarForma = (solicitud: ConId) =>
    this.casosDeUso.cambiarForma.ejecutar(operadorDe(solicitud), {
      recetaId: solicitud.params.recetaId,
      vista: vistaDe(solicitud),
      puedeEditarProductos: contextoDe(solicitud).permisos.has('cuentas-por-cobrar.productos.editar'),
    });

  inactivar = (solicitud: ConId) => this.cambiarEstado(solicitud, false);

  reactivar = (solicitud: ConId) => this.cambiarEstado(solicitud, true);

  eliminar = async (solicitud: ConId, respuesta: FastifyReply) => {
    await this.casosDeUso.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.recetaId);
    return respuesta.status(204).send();
  };

  private cambiarEstado(solicitud: ConId, activa: boolean) {
    return this.casosDeUso.cambiarEstado.ejecutar(operadorDe(solicitud), {
      recetaId: solicitud.params.recetaId,
      activa,
      vista: vistaDe(solicitud),
      puedeEditarProductos: contextoDe(solicitud).permisos.has('cuentas-por-cobrar.productos.editar'),
    });
  }
}
