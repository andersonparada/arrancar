import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import type { ConsultaDeVigencia } from './cifras.esquemas-http.js';

/** Lo que el controlador necesita de una tabla de cifras de la ley: leerla (con o sin fecha) y agregarle una fila. */
export interface CasosDeUsoDeCifra<Fila, Nueva> {
  listar(fecha: string | undefined): Promise<Fila[]>;
  agregar(operador: Operador, nueva: Nueva): Promise<Fila>;
}

/** Quien carga la cifra: soporte sin empresa (las cifras son de la instalación; la transacción lleva solo su usuario). */
function operadorDeSoporte(solicitud: FastifyRequest): Operador {
  const { usuario } = contextoDe(solicitud);
  return { empresaId: '', cuentaId: '', usuarioId: usuario.id, esSuperacceso: usuario.esSuperacceso };
}

/** Controlador delgado de una tabla de cifras de la ley; sirve a las cinco con sus propios casos de uso. */
export class ControladorDeCifra<Fila, Nueva> {
  constructor(private readonly casosDeUso: CasosDeUsoDeCifra<Fila, Nueva>) {}

  listar = (solicitud: FastifyRequest<{ Querystring: ConsultaDeVigencia }>) =>
    this.casosDeUso.listar(solicitud.query.fecha);

  agregar = async (solicitud: FastifyRequest<{ Body: Nueva }>, respuesta: FastifyReply) => {
    const creada = await this.casosDeUso.agregar(operadorDeSoporte(solicitud), solicitud.body as Nueva);
    return respuesta.status(201).send(creada);
  };
}
