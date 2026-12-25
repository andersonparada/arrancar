import type { FastifyReply, FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { DeshacerEntregaDeAnticipo } from '../aplicacion/casos-uso/entregas/deshacer-entrega-de-anticipo.js';
import type { AsignarAnticipoARetiro } from '../aplicacion/casos-uso/entregas/asignar-anticipo-a-retiro.js';
import type { EntregarAnticipoDeRetiro } from '../aplicacion/casos-uso/entregas/entregar-anticipo-de-retiro.js';
import type { ListarAnticiposDelRetiro } from '../aplicacion/casos-uso/entregas/listar-anticipos-del-retiro.js';
import type { QuitarAnticipoDelRetiro } from '../aplicacion/casos-uso/entregas/quitar-anticipo-del-retiro.js';
import { CONSTANCIAS } from '../dominio/pagos/datos-de-pago.js';
import { vistaDeMontosDe } from './planillas.controlador.js';

const delRetiro = z.object({ retiroId: z.uuid() });
const delAnticipo = z.object({ retiroId: z.uuid(), descuentoId: z.uuid() });
const asignacion = z.object({ descuentoId: z.uuid() });
const entrega = z.object({ constancia: z.enum(CONSTANCIAS) });
const deshacer = z.object({ motivo: z.string().trim().max(300) });

type DelRetiro = z.infer<typeof delRetiro>;
type DelAnticipo = z.infer<typeof delAnticipo>;

export interface CasosDeUsoDeAnticiposDeRetiro {
  listar: ListarAnticiposDelRetiro;
  asignar: AsignarAnticipoARetiro;
  quitar: QuitarAnticipoDelRetiro;
  entregar: EntregarAnticipoDeRetiro;
  deshacer: DeshacerEntregaDeAnticipo;
}

/** Los anticipos que se entregan con el efectivo de un retiro; traduce HTTP a casos de uso sin reglas de negocio. */
export class AnticiposDeRetiroControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeAnticiposDeRetiro) {}

  listar = (solicitud: FastifyRequest<{ Params: DelRetiro }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), {
      retiroId: solicitud.params.retiroId,
      vista: vistaDeMontosDe(solicitud),
    });

  asignar = async (
    solicitud: FastifyRequest<{ Params: DelRetiro; Body: z.infer<typeof asignacion> }>,
    respuesta: FastifyReply,
  ) => {
    const hecho = await this.casosDeUso.asignar.ejecutar(operadorDe(solicitud), {
      retiroId: solicitud.params.retiroId,
      descuentoId: solicitud.body.descuentoId,
      vista: vistaDeMontosDe(solicitud),
    });
    return respuesta.status(201).send(hecho);
  };

  quitar = async (solicitud: FastifyRequest<{ Params: DelAnticipo }>, respuesta: FastifyReply) => {
    await this.casosDeUso.quitar.ejecutar(operadorDe(solicitud), {
      ...solicitud.params,
      vista: vistaDeMontosDe(solicitud),
    });
    return respuesta.status(204).send();
  };

  entregar = (solicitud: FastifyRequest<{ Params: DelAnticipo; Body: z.infer<typeof entrega> }>) =>
    this.casosDeUso.entregar.ejecutar(operadorDe(solicitud), {
      ...solicitud.params,
      constancia: solicitud.body.constancia,
      vista: vistaDeMontosDe(solicitud),
    });

  deshacer = (solicitud: FastifyRequest<{ Params: DelAnticipo; Body: z.infer<typeof deshacer> }>) =>
    this.casosDeUso.deshacer.ejecutar(operadorDe(solicitud), {
      ...solicitud.params,
      motivo: solicitud.body.motivo,
      vista: vistaDeMontosDe(solicitud),
    });
}

const tags = ['Planilla'];
const BASE = '/planilla/retiros/:retiroId/anticipos';

/** Entregar pide lo mismo que marcar la entrega de un recibo; deshacerla, lo de anular un pago. */
function rutasDeLaEntrega(app: Parameters<FastifyPluginAsyncZod>[0], controlador: AnticiposDeRetiroControlador) {
  const conAnticipo = { tags, params: delAnticipo };
  app.post(`${BASE}/:descuentoId/entregar`, {
    schema: { ...conAnticipo, body: entrega },
    preHandler: proteger({ permiso: 'planilla.pagos.pagar' }),
    handler: controlador.entregar,
  });
  app.post(`${BASE}/:descuentoId/deshacer-entrega`, {
    schema: { ...conAnticipo, body: deshacer },
    preHandler: proteger({ permiso: 'planilla.pagos.anular' }),
    handler: controlador.deshacer,
  });
}

/** Asignar y quitar piden pagar anticipos; entregar, lo mismo que marcar la entrega de un recibo (solo el custodio). */
export function rutasDeAnticiposDeRetiro(controlador: AnticiposDeRetiroControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const asignar = proteger({ permiso: 'planilla.anticipos.pagar' });
    const conAnticipo = { tags, params: delAnticipo };
    app.get(BASE, {
      schema: { tags, params: delRetiro },
      preHandler: proteger({ permiso: 'planilla.pagos.ver' }),
      handler: controlador.listar,
    });
    app.post(BASE, {
      schema: { tags, params: delRetiro, body: asignacion },
      preHandler: asignar,
      handler: controlador.asignar,
    });
    app.post(`${BASE}/:descuentoId/quitar`, { schema: conAnticipo, preHandler: asignar, handler: controlador.quitar });
    rutasDeLaEntrega(app, controlador);
  };
}
