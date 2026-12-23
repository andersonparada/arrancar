import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type {
  CerrarCuadrilla,
  ReabrirCuadrilla,
} from '../aplicacion/casos-uso/cuadrillas/cambiar-estado-de-cuadrilla.js';
import type {
  EliminarCuadrilla,
  ListarCuadrillas,
  ObtenerCuadrilla,
} from '../aplicacion/casos-uso/cuadrillas/consultar-y-eliminar-cuadrillas.js';
import type { CrearCuadrilla } from '../aplicacion/casos-uso/cuadrillas/crear-cuadrilla.js';
import type { EditarCuadrilla } from '../aplicacion/casos-uso/cuadrillas/editar-cuadrilla.js';
import type { VistaDeCuadrilla } from '../aplicacion/dto/cuadrilla.dto.js';
import type { ConsultaDeCuadrillas, CuadrillaSolicitada, ParamsCuadrilla } from './cuadrillas.esquemas-http.js';
import { PERMISO_VER_MONTOS } from './puestos.controlador.js';

export interface CasosDeUsoDeCuadrillas {
  listar: ListarCuadrillas;
  obtener: ObtenerCuadrilla;
  crear: CrearCuadrilla;
  editar: EditarCuadrilla;
  cerrar: CerrarCuadrilla;
  reabrir: ReabrirCuadrilla;
  eliminar: EliminarCuadrilla;
}

export const vistaDeCuadrillaDe = (solicitud: FastifyRequest): VistaDeCuadrilla => ({
  verMontos: contextoDe(solicitud).permisos.has(PERMISO_VER_MONTOS),
});

type Con<Params = unknown, Body = unknown> = FastifyRequest<{ Params: Params; Body: Body }>;

export class CuadrillasControlador {
  constructor(private readonly casos: CasosDeUsoDeCuadrillas) {}

  listar = (solicitud: FastifyRequest<{ Querystring: ConsultaDeCuadrillas }>) =>
    this.casos.listar.ejecutar(operadorDe(solicitud), solicitud.query, vistaDeCuadrillaDe(solicitud));

  obtener = (solicitud: Con<ParamsCuadrilla>) =>
    this.casos.obtener.ejecutar(operadorDe(solicitud), solicitud.params.cuadrillaId, vistaDeCuadrillaDe(solicitud));

  crear = async (solicitud: Con<unknown, CuadrillaSolicitada>, respuesta: FastifyReply) => {
    const vista = vistaDeCuadrillaDe(solicitud);
    const cuadrilla = await this.casos.crear.ejecutar(operadorDe(solicitud), solicitud.body, vista);
    return respuesta.status(201).send(cuadrilla);
  };

  editar = (solicitud: Con<ParamsCuadrilla, CuadrillaSolicitada>) =>
    this.casos.editar.ejecutar(operadorDe(solicitud), {
      cuadrillaId: solicitud.params.cuadrillaId,
      solicitud: solicitud.body,
      vista: vistaDeCuadrillaDe(solicitud),
    });

  cerrar = (solicitud: Con<ParamsCuadrilla, { vigenteHasta: string }>) =>
    this.casos.cerrar.ejecutar(operadorDe(solicitud), {
      cuadrillaId: solicitud.params.cuadrillaId,
      vigenteHasta: solicitud.body.vigenteHasta,
      vista: vistaDeCuadrillaDe(solicitud),
    });

  reabrir = (solicitud: Con<ParamsCuadrilla, { vigenteHasta: string | null }>) =>
    this.casos.reabrir.ejecutar(operadorDe(solicitud), {
      cuadrillaId: solicitud.params.cuadrillaId,
      vigenteHasta: solicitud.body.vigenteHasta,
      vista: vistaDeCuadrillaDe(solicitud),
    });

  eliminar = async (solicitud: Con<ParamsCuadrilla>, respuesta: FastifyReply) => {
    await this.casos.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.cuadrillaId);
    return respuesta.status(204).send();
  };
}
