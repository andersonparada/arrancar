import type { FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import type { AnularInicioDeProduccion } from '../aplicacion/casos-uso/plantaciones/anular-inicio-de-produccion.js';
import type { IniciarProduccion } from '../aplicacion/casos-uso/plantaciones/iniciar-produccion.js';
import type { RetirarPlantacion } from '../aplicacion/casos-uso/plantaciones/retirar-plantacion.js';
import type {
  AnulacionDeInicioSolicitada,
  InicioDeProduccionSolicitado,
  RetiroSolicitado,
} from './produccion-de-plantaciones.esquemas-http.js';
import type { ParamsPlantacion } from './plantaciones.esquemas-http.js';
import { PERMISO_VER_COSTOS } from './vista-de-costos.js';

export interface CasosDeUsoDeProduccion {
  iniciar: IniciarProduccion;
  anularInicio: AnularInicioDeProduccion;
  retirar: RetirarPlantacion;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class ProduccionDePlantacionesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeProduccion) {}

  iniciar = (solicitud: FastifyRequest<{ Params: ParamsPlantacion; Body: InicioDeProduccionSolicitado }>) =>
    this.casosDeUso.iniciar.ejecutar(operadorDe(solicitud), {
      plantacionId: solicitud.params.plantacionId,
      solicitud: { fecha: solicitud.body.fecha ?? undefined },
    });

  anularInicio = (solicitud: FastifyRequest<{ Params: ParamsPlantacion; Body: AnulacionDeInicioSolicitada }>) =>
    this.casosDeUso.anularInicio.ejecutar(operadorDe(solicitud), {
      plantacionId: solicitud.params.plantacionId,
      motivo: solicitud.body.motivo,
      vista: { verCostos: contextoDe(solicitud).permisos.has(PERMISO_VER_COSTOS) },
    });

  retirar = (solicitud: FastifyRequest<{ Params: ParamsPlantacion; Body: RetiroSolicitado }>) =>
    this.casosDeUso.retirar.ejecutar(operadorDe(solicitud), {
      plantacionId: solicitud.params.plantacionId,
      solicitud: { causa: solicitud.body.causa, fecha: solicitud.body.fecha ?? undefined },
    });
}
