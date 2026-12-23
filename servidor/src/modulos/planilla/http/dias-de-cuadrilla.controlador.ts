import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { GuardarDiaDeCuadrilla } from '../aplicacion/casos-uso/dias-de-cuadrilla/guardar-dia.js';
import type { PrepararDiaDeCuadrilla } from '../aplicacion/casos-uso/dias-de-cuadrilla/preparar-dia.js';
import type { DiaSolicitado, PantallaSolicitada } from './dias-de-cuadrilla.esquemas-http.js';

export interface CasosDeUsoDeDias {
  preparar: PrepararDiaDeCuadrilla;
  guardar: GuardarDiaDeCuadrilla;
}

export class DiasDeCuadrillaControlador {
  constructor(private readonly casos: CasosDeUsoDeDias) {}

  pantalla = (solicitud: FastifyRequest<{ Querystring: PantallaSolicitada }>) =>
    this.casos.preparar.ejecutar(operadorDe(solicitud), solicitud.query);

  guardar = async (solicitud: FastifyRequest<{ Body: DiaSolicitado }>, respuesta: FastifyReply) => {
    const dia = await this.casos.guardar.ejecutar(operadorDe(solicitud), solicitud.body);
    return respuesta.status(201).send(dia);
  };
}
