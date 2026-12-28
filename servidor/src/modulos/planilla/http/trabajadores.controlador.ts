import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AltaRapidaDeTrabajadores } from '../aplicacion/casos-uso/alta-rapida/alta-rapida-de-trabajadores.js';
import type { CorregirCondicion } from '../aplicacion/casos-uso/condiciones/corregir-condicion.js';
import type { CrearCondicion } from '../aplicacion/casos-uso/condiciones/crear-condicion.js';
import type { EliminarCondicion } from '../aplicacion/casos-uso/condiciones/eliminar-condicion.js';
import type { AnularTerminacion } from '../aplicacion/casos-uso/trabajadores/anular-terminacion.js';
import type { CambiarAfiliacion } from '../aplicacion/casos-uso/trabajadores/cambiar-afiliacion.js';
import type { CompletarDatosDelTrabajador } from '../aplicacion/casos-uso/trabajadores/completar-datos-del-trabajador.js';
import type { CrearTrabajador } from '../aplicacion/casos-uso/trabajadores/crear-trabajador.js';
import type { EditarTrabajador } from '../aplicacion/casos-uso/trabajadores/editar-trabajador.js';
import type { EliminarTrabajador } from '../aplicacion/casos-uso/trabajadores/eliminar-trabajador.js';
import type { IniciarRelacion } from '../aplicacion/casos-uso/trabajadores/iniciar-relacion.js';
import type {
  ListarTrabajadores,
  ObtenerTrabajador,
} from '../aplicacion/casos-uso/trabajadores/listar-y-obtener-trabajadores.js';
import type { TerminarRelacionesEnLote } from '../aplicacion/casos-uso/trabajadores/terminar-relaciones-en-lote.js';
import type { TerminarRelacion } from '../aplicacion/casos-uso/trabajadores/terminar-relacion.js';
import type { VistaDelTrabajador } from '../aplicacion/dto/trabajador.dto.js';
import { PERMISO_VER_MONTOS } from './puestos.controlador.js';
import type {
  AfiliacionSolicitada,
  AltaRapidaSolicitada,
  CompletarSolicitado,
  CondicionSinFechaSolicitada,
  CondicionSolicitada,
  ConsultaDeTrabajadores,
  EdicionSolicitada,
  ParamsCondicion,
  ParamsTrabajador,
  ReingresoSolicitado,
  TrabajadorNuevo,
} from './trabajadores.esquemas-http.js';
import type { TerminacionEnLoteSolicitada, TerminacionSolicitada } from './trabajadores.esquemas-de-terminacion.js';

/** Con este permiso se ve y se cambia la cuenta bancaria completa; sin él sale enmascarada. */
export const PERMISO_CUENTA_BANCARIA = 'planilla.trabajadores.cuenta-bancaria';

export interface CasosDeUsoDeTrabajadores {
  listar: ListarTrabajadores;
  obtener: ObtenerTrabajador;
  crear: CrearTrabajador;
  editar: EditarTrabajador;
  eliminar: EliminarTrabajador;
  altaRapida: AltaRapidaDeTrabajadores;
  completar: CompletarDatosDelTrabajador;
  afiliacion: CambiarAfiliacion;
  terminar: TerminarRelacion;
  terminarEnLote: TerminarRelacionesEnLote;
  anularTerminacion: AnularTerminacion;
  reingresar: IniciarRelacion;
  crearCondicion: CrearCondicion;
  corregirCondicion: CorregirCondicion;
  eliminarCondicion: EliminarCondicion;
}

/** Quién mira: si ve montos y si ve la cuenta completa. */
export const vistaDelTrabajadorDe = (solicitud: FastifyRequest): VistaDelTrabajador => {
  const { permisos } = contextoDe(solicitud);
  return { verMontos: permisos.has(PERMISO_VER_MONTOS), verCuenta: permisos.has(PERMISO_CUENTA_BANCARIA) };
};

type Con<Params = unknown, Body = unknown, Query = unknown> = FastifyRequest<{
  Params: Params;
  Body: Body;
  Querystring: Query;
}>;

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class TrabajadoresControlador {
  constructor(private readonly casos: CasosDeUsoDeTrabajadores) {}

  listar = (solicitud: FastifyRequest<{ Querystring: ConsultaDeTrabajadores }>) => {
    const { activo, datosIncompletos, enFecha } = solicitud.query;
    return this.casos.listar.ejecutar(operadorDe(solicitud), {
      filtro: {
        ...(activo === undefined ? {} : { activo: activo === 'true' }),
        ...(datosIncompletos ? { soloConDatosIncompletos: true } : {}),
        ...(enFecha ? { enFecha } : {}),
      },
      vista: vistaDelTrabajadorDe(solicitud),
    });
  };

  obtener = (solicitud: FastifyRequest<{ Params: ParamsTrabajador }>) =>
    this.casos.obtener.ejecutar(operadorDe(solicitud), {
      trabajadorId: solicitud.params.trabajadorId,
      vista: vistaDelTrabajadorDe(solicitud),
    });

  crear = async (solicitud: FastifyRequest<{ Body: TrabajadorNuevo }>, respuesta: FastifyReply) => {
    const ficha = await this.casos.crear.ejecutar(
      operadorDe(solicitud),
      solicitud.body,
      vistaDelTrabajadorDe(solicitud),
    );
    return respuesta.status(201).send(ficha);
  };

  editar = (solicitud: Con<ParamsTrabajador, EdicionSolicitada>) =>
    this.casos.editar.ejecutar(operadorDe(solicitud), {
      trabajadorId: solicitud.params.trabajadorId,
      solicitud: solicitud.body,
      vista: vistaDelTrabajadorDe(solicitud),
    });

  eliminar = async (solicitud: FastifyRequest<{ Params: ParamsTrabajador }>, respuesta: FastifyReply) => {
    await this.casos.eliminar.ejecutar(operadorDe(solicitud), solicitud.params.trabajadorId);
    return respuesta.status(204).send();
  };

  altaRapida = async (solicitud: FastifyRequest<{ Body: AltaRapidaSolicitada }>, respuesta: FastifyReply) => {
    const altas = await this.casos.altaRapida.ejecutar(
      operadorDe(solicitud),
      solicitud.body,
      vistaDelTrabajadorDe(solicitud),
    );
    return respuesta.status(201).send(altas);
  };

  completar = (solicitud: Con<ParamsTrabajador, CompletarSolicitado>) =>
    this.casos.completar.ejecutar(operadorDe(solicitud), {
      trabajadorId: solicitud.params.trabajadorId,
      datos: solicitud.body,
      vista: vistaDelTrabajadorDe(solicitud),
    });

  afiliacion = (solicitud: Con<ParamsTrabajador, AfiliacionSolicitada>) => {
    const { motivo, ...afiliacion } = solicitud.body;
    return this.casos.afiliacion.ejecutar(operadorDe(solicitud), {
      trabajadorId: solicitud.params.trabajadorId,
      afiliacion,
      motivo,
      vista: vistaDelTrabajadorDe(solicitud),
    });
  };

  terminar = (solicitud: Con<ParamsTrabajador, TerminacionSolicitada>) => {
    const { confirmoSinInamovilidad, confirmoRenunciaEscritaYVoluntaria, constaPorEscrito, ...terminacion } =
      solicitud.body;
    return this.casos.terminar.ejecutar(operadorDe(solicitud), {
      trabajadorId: solicitud.params.trabajadorId,
      terminacion,
      confirmoSinInamovilidad,
      confirmoRenunciaEscritaYVoluntaria,
      constaPorEscrito,
      vista: vistaDelTrabajadorDe(solicitud),
    });
  };

  terminarEnLote = (solicitud: Con<unknown, TerminacionEnLoteSolicitada>) =>
    this.casos.terminarEnLote.ejecutar(operadorDe(solicitud), solicitud.body);

  anularTerminacion = (solicitud: FastifyRequest<{ Params: ParamsTrabajador }>) =>
    this.casos.anularTerminacion.ejecutar(operadorDe(solicitud), {
      trabajadorId: solicitud.params.trabajadorId,
      vista: vistaDelTrabajadorDe(solicitud),
    });

  reingresar = (solicitud: Con<ParamsTrabajador, ReingresoSolicitado>) =>
    this.casos.reingresar.ejecutar(operadorDe(solicitud), {
      trabajadorId: solicitud.params.trabajadorId,
      relacion: solicitud.body.relacion,
      condicion: solicitud.body.condicion,
      vista: vistaDelTrabajadorDe(solicitud),
    });

  crearCondicion = (solicitud: Con<ParamsTrabajador, CondicionSolicitada>) =>
    this.casos.crearCondicion.ejecutar(operadorDe(solicitud), {
      trabajadorId: solicitud.params.trabajadorId,
      solicitud: solicitud.body,
      vista: vistaDelTrabajadorDe(solicitud),
    });

  corregirCondicion = (solicitud: Con<ParamsCondicion, CondicionSinFechaSolicitada>) =>
    this.casos.corregirCondicion.ejecutar(operadorDe(solicitud), {
      condicionId: solicitud.params.condicionId,
      solicitud: solicitud.body,
      vista: vistaDelTrabajadorDe(solicitud),
    });

  eliminarCondicion = (solicitud: FastifyRequest<{ Params: ParamsCondicion }>) =>
    this.casos.eliminarCondicion.ejecutar(operadorDe(solicitud), {
      condicionId: solicitud.params.condicionId,
      vista: vistaDelTrabajadorDe(solicitud),
    });
}
