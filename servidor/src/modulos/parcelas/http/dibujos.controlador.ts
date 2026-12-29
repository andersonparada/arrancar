import type { FastifyReply, FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AnularDibujo, MostrarDibujoEnElPlano } from '../aplicacion/casos-uso/dibujos/cambiar-dibujo.js';
import type { ObtenerPlano } from '../aplicacion/casos-uso/dibujos/obtener-plano.js';
import type { ListarDibujos } from '../aplicacion/casos-uso/dibujos/listar-dibujos.js';
import type { RegistrarDibujo } from '../aplicacion/casos-uso/dibujos/registrar-dibujo.js';
import type {
  esquemaAnulacionDeDibujo,
  esquemaConsultaDePlano,
  esquemaDibujo,
  esquemaParamsDeParcelaDibujo,
  esquemaParamsDibujo,
} from './dibujos.esquemas-http.js';

export interface CasosDeUsoDeDibujos {
  listar: ListarDibujos;
  registrar: RegistrarDibujo;
  mostrarEnElPlano: MostrarDibujoEnElPlano;
  anular: AnularDibujo;
  plano: ObtenerPlano;
}

type DeParcela = { Params: z.infer<typeof esquemaParamsDeParcelaDibujo> };
type DeDibujo = { Params: z.infer<typeof esquemaParamsDibujo> };

export class DibujosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDibujos) {}

  listar = (solicitud: FastifyRequest<DeParcela>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), solicitud.params.parcelaId);

  plano = (solicitud: FastifyRequest<{ Querystring: z.infer<typeof esquemaConsultaDePlano> }>) =>
    this.casosDeUso.plano.ejecutar(operadorDe(solicitud), solicitud.query.localidadId);

  registrar = async (
    solicitud: FastifyRequest<DeParcela & { Body: z.infer<typeof esquemaDibujo> }>,
    respuesta: FastifyReply,
  ) => {
    const dibujos = await this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), {
      parcelaId: solicitud.params.parcelaId,
      solicitud: solicitud.body,
    });
    return respuesta.status(201).send(dibujos);
  };

  mostrarEnElPlano = (solicitud: FastifyRequest<DeDibujo>) =>
    this.casosDeUso.mostrarEnElPlano.ejecutar(operadorDe(solicitud), solicitud.params.dibujoId);

  anular = (solicitud: FastifyRequest<DeDibujo & { Body: z.infer<typeof esquemaAnulacionDeDibujo> }>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      dibujoId: solicitud.params.dibujoId,
      motivo: solicitud.body.motivo,
    });
}
