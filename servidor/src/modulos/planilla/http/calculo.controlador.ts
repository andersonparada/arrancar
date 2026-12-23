import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AjustarLinea } from '../aplicacion/casos-uso/planillas/ajustar-linea.js';
import type { AnularPlanilla } from '../aplicacion/casos-uso/planillas/anular-planilla.js';
import type { AprobarPlanilla } from '../aplicacion/casos-uso/planillas/aprobar-planilla.js';
import type { CalcularPlanilla } from '../aplicacion/casos-uso/planillas/calcular-planilla.js';
import type { CrearComplementaria } from '../aplicacion/casos-uso/planillas/crear-complementaria.js';
import type {
  CambiosDesdeLaUltimaAprobada,
  ListarComputosDeFiniquito,
  ListarRecibos,
} from '../aplicacion/casos-uso/planillas/recibos-y-ficha.js';
import type { VolverABorrador } from '../aplicacion/casos-uso/planillas/volver-a-borrador.js';
import type {
  AjusteDeLineaSolicitado,
  AnulacionSolicitada,
  AprobacionSolicitada,
  ComplementariaSolicitada,
  ParamsLinea,
  ParamsPlanilla,
} from './planillas.esquemas-http.js';
import { vistaDeMontosDe } from './planillas.controlador.js';

export interface CasosDeUsoDeCalculo {
  calcular: CalcularPlanilla;
  aprobar: AprobarPlanilla;
  anular: AnularPlanilla;
  volverABorrador: VolverABorrador;
  complementaria: CrearComplementaria;
  ajustarLinea: AjustarLinea;
  recibos: ListarRecibos;
  computos: ListarComputosDeFiniquito;
  cambios: CambiosDesdeLaUltimaAprobada;
}

type ConParams = FastifyRequest<{ Params: ParamsPlanilla }>;

/** Calcular, ajustar, aprobar y anular planillas; traduce HTTP a casos de uso sin reglas de negocio. */
export class CalculoControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeCalculo) {}

  calcular = (solicitud: ConParams) =>
    this.casosDeUso.calcular.ejecutar(operadorDe(solicitud), {
      planillaId: solicitud.params.planillaId,
      vista: vistaDeMontosDe(solicitud),
    });

  aprobar = (solicitud: FastifyRequest<{ Params: ParamsPlanilla; Body: AprobacionSolicitada }>) =>
    this.casosDeUso.aprobar.ejecutar(operadorDe(solicitud), {
      planillaId: solicitud.params.planillaId,
      solicitud: solicitud.body,
      vista: vistaDeMontosDe(solicitud),
    });

  anular = (solicitud: FastifyRequest<{ Params: ParamsPlanilla; Body: AnulacionSolicitada }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      planillaId: solicitud.params.planillaId,
      solicitud: { motivo: solicitud.body.motivo, fecha: solicitud.body.fecha ?? undefined },
      vista: vistaDeMontosDe(solicitud),
    });

  volverABorrador = (solicitud: ConParams) =>
    this.casosDeUso.volverABorrador.ejecutar(operadorDe(solicitud), {
      planillaId: solicitud.params.planillaId,
      vista: vistaDeMontosDe(solicitud),
    });

  complementaria = async (
    solicitud: FastifyRequest<{ Params: ParamsPlanilla; Body: ComplementariaSolicitada }>,
    respuesta: FastifyReply,
  ) => {
    const nueva = await this.casosDeUso.complementaria.ejecutar(operadorDe(solicitud), {
      planillaId: solicitud.params.planillaId,
      fechaDePago: solicitud.body.fechaDePago ?? null,
      vista: vistaDeMontosDe(solicitud),
    });
    return respuesta.status(201).send(nueva);
  };

  ajustarLinea = (solicitud: FastifyRequest<{ Params: ParamsLinea; Body: AjusteDeLineaSolicitado }>) =>
    this.casosDeUso.ajustarLinea.ejecutar(operadorDe(solicitud), {
      linea: solicitud.params,
      solicitud: solicitud.body,
      vista: vistaDeMontosDe(solicitud),
    });

  recibos = (solicitud: ConParams) =>
    this.casosDeUso.recibos.ejecutar(operadorDe(solicitud), {
      planillaId: solicitud.params.planillaId,
      vista: vistaDeMontosDe(solicitud),
    });

  computos = (solicitud: ConParams) =>
    this.casosDeUso.computos.ejecutar(operadorDe(solicitud), {
      planillaId: solicitud.params.planillaId,
      vista: vistaDeMontosDe(solicitud),
    });

  cambios = (solicitud: ConParams) =>
    this.casosDeUso.cambios.ejecutar(operadorDe(solicitud), {
      planillaId: solicitud.params.planillaId,
      vista: vistaDeMontosDe(solicitud),
      puedeAprobar: contextoDe(solicitud).permisos.has('planilla.planillas.aprobar'),
    });
}
