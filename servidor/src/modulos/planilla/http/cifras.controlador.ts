import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ConsultaDeVigencia } from './cifras.esquemas-http.js';

/** Lo que el controlador necesita de una tabla de cifras de la ley: leerla (con o sin fecha) y agregarle una fila. */
export interface CasosDeUsoDeCifra<Fila, Nueva> {
  listar(fecha: string | undefined): Promise<Fila[]>;
  agregar(operador: Operador, nueva: Nueva): Promise<Fila>;
}

/** Controlador delgado de una tabla de cifras de la ley; sirve a las cinco con sus propios casos de uso. */
export class ControladorDeCifra<Fila, Nueva> {
  constructor(private readonly casosDeUso: CasosDeUsoDeCifra<Fila, Nueva>) {}

  listar = (solicitud: FastifyRequest<{ Querystring: ConsultaDeVigencia }>) =>
    this.casosDeUso.listar(solicitud.query.fecha);

  agregar = async (solicitud: FastifyRequest<{ Body: Nueva }>, respuesta: FastifyReply) => {
    const creada = await this.casosDeUso.agregar(operadorDe(solicitud), solicitud.body as Nueva);
    return respuesta.status(201).send(creada);
  };
}
