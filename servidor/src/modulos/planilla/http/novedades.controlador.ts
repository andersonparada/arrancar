import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularNovedad } from '../aplicacion/casos-uso/novedades/anular-novedad.js';
import type { JustificarFalta } from '../aplicacion/casos-uso/novedades/justificar-falta.js';
import type {
  ListarNovedades,
  ListarNovedadesDeLaPlanilla,
} from '../aplicacion/casos-uso/novedades/listar-novedades.js';
import type { RegistrarNovedades } from '../aplicacion/casos-uso/novedades/registrar-novedades.js';
import type {
  ConsultaDeNovedades,
  JustificacionSolicitada,
  LoteDeCampoSolicitado,
  LoteDeNovedadesSolicitado,
  ParamsNovedad,
} from './novedades.esquemas-http.js';
import { vistaDeMontosDe } from './planillas.controlador.js';
import type { ParamsPlanilla } from './planillas.esquemas-http.js';

export interface CasosDeUsoDeNovedades {
  listar: ListarNovedades;
  listarDeLaPlanilla: ListarNovedadesDeLaPlanilla;
  registrar: RegistrarNovedades;
  anular: AnularNovedad;
  justificar: JustificarFalta;
}

/** Traduce las peticiones HTTP a casos de uso; no contiene reglas de negocio. */
export class NovedadesControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeNovedades) {}

  listar = (solicitud: FastifyRequest<{ Querystring: ConsultaDeNovedades }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      filtro: solicitud.query,
      vista: vistaDeMontosDe(solicitud),
    });

  listarDeLaPlanilla = (solicitud: FastifyRequest<{ Params: ParamsPlanilla }>) =>
    this.casosDeUso.listarDeLaPlanilla.ejecutar(operadorDe(solicitud), {
      planillaId: solicitud.params.planillaId,
      vista: vistaDeMontosDe(solicitud),
    });

  /** El lote de la planilla: cada novedad se revisa contra su período y su grupo. */
  registrarEnLaPlanilla = async (
    solicitud: FastifyRequest<{ Params: ParamsPlanilla; Body: LoteDeNovedadesSolicitado }>,
    respuesta: FastifyReply,
  ) => {
    const creadas = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), {
      novedades: solicitud.body.novedades,
      planillaId: solicitud.params.planillaId,
      vista: vistaDeMontosDe(solicitud),
    });
    return respuesta.status(201).send(creadas);
  };

  /** El lote del celular: sin planilla, solo contra la condición vigente de cada persona. */
  registrarDeCampo = async (solicitud: FastifyRequest<{ Body: LoteDeCampoSolicitado }>, respuesta: FastifyReply) => {
    const creadas = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), {
      novedades: solicitud.body.novedades,
      planillaId: null,
      claveDeIdempotencia: solicitud.body.claveDeIdempotencia,
      vista: vistaDeMontosDe(solicitud),
    });
    return respuesta.status(201).send(creadas);
  };

  justificar = (solicitud: FastifyRequest<{ Params: ParamsNovedad; Body: JustificacionSolicitada }>) => {
    const vista = vistaDeMontosDe(solicitud);
    return this.casosDeUso.justificar.ejecutar(operadorDe(solicitud), {
      novedadId: solicitud.params.novedadId,
      motivo: solicitud.body.motivo,
      claveDeIdempotencia: solicitud.body.claveDeIdempotencia,
      vista,
      puedeDevolver: vista.verMontos && contextoDe(solicitud).permisos.has('planilla.planillas.calcular'),
    });
  };

  anular = async (solicitud: FastifyRequest<{ Params: ParamsNovedad }>, respuesta: FastifyReply) => {
    await this.casosDeUso.anular.ejecutar(operadorDe(solicitud), solicitud.params.novedadId);
    return respuesta.status(204).send();
  };
}
