import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import {
  decimalObligatorio,
  fechaObligatoria,
  idObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { CalcularGoce, PeticionDeGoce } from '../aplicacion/casos-uso/vacaciones/calcular-goce.js';
import type { RegistrarGoce } from '../aplicacion/casos-uso/vacaciones/registrar-goce.js';
import { PAGOS_DE_VACACIONES } from '../dominio/datos-de-novedad.js';
import { PERMISO_VER_MONTOS } from './puestos.controlador.js';

const esquemaDelGoce = z.object({
  trabajadorId: idObligatorio(),
  primerDia: fechaObligatoria(),
  diasHabiles: decimalObligatorio(2),
  pago: z.enum(PAGOS_DE_VACACIONES).default('planilla'),
  observaciones: textoOpcional(300),
  sabadoNoSeTrabaja: z.boolean().default(false),
});

const peticionDe = (solicitud: FastifyRequest): PeticionDeGoce => {
  const cuerpo = solicitud.body as z.infer<typeof esquemaDelGoce>;
  return {
    solicitud: { ...cuerpo, observaciones: cuerpo.observaciones ?? null },
    vista: { verMontos: contextoDe(solicitud).permisos.has(PERMISO_VER_MONTOS) },
  };
};

/** El goce de vacaciones: calcularlo (solo muestra) y registrarlo. Se anula como cualquier novedad. */
export function rutasDeVacaciones(casos: { calcular: CalcularGoce; registrar: RegistrarGoce }): FastifyPluginAsyncZod {
  return async (app) => {
    const opciones = {
      schema: { tags: ['Planilla'], body: esquemaDelGoce },
      preHandler: proteger({ permiso: 'planilla.novedades.crear' }),
    };
    app.post('/planilla/vacaciones/calcular', {
      ...opciones,
      handler: (solicitud) => casos.calcular.ejecutar(operadorDe(solicitud), peticionDe(solicitud)),
    });
    app.post('/planilla/vacaciones', {
      ...opciones,
      handler: async (solicitud, respuesta) =>
        respuesta.status(201).send(await casos.registrar.ejecutar(operadorDe(solicitud), peticionDe(solicitud))),
    });
  };
}
