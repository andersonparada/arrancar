import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AgregarPrecioDeLabor } from '../aplicacion/casos-uso/precios-de-labor/agregar-precio.js';
import type { AnularPrecioDeLabor } from '../aplicacion/casos-uso/precios-de-labor/anular-precio.js';
import type { ListarPreciosQueNoAlcanzan } from '../aplicacion/casos-uso/precios-de-labor/listar-precios-que-no-alcanzan.js';
import type { ListarPreciosDeLabor } from '../aplicacion/casos-uso/precios-de-labor/listar-precios.js';
import { vistaDeLabores } from './labores.controlador.js';
import type * as http from './labores.esquemas-http.js';

export interface CasosDeUsoDePrecios {
  listar: ListarPreciosDeLabor;
  queNoAlcanzan: ListarPreciosQueNoAlcanzan;
  agregar: AgregarPrecioDeLabor;
  anular: AnularPrecioDeLabor;
}

export class PreciosDeLaborControlador {
  constructor(private readonly casos: CasosDeUsoDePrecios) {}

  listar = (solicitud: FastifyRequest<{ Querystring: http.ConsultaDePrecios }>) =>
    this.casos.listar.ejecutar(operadorDe(solicitud), solicitud.query.formaDeLaborId ?? null);

  queNoAlcanzan = (solicitud: FastifyRequest) => this.casos.queNoAlcanzan.ejecutar(operadorDe(solicitud));

  agregar = async (solicitud: FastifyRequest<{ Body: http.PrecioSolicitado }>, respuesta: FastifyReply) => {
    const resultado = await this.casos.agregar.ejecutar(
      operadorDe(solicitud),
      solicitud.body,
      vistaDeLabores(solicitud),
    );
    return respuesta.status(201).send(resultado);
  };

  anular = (solicitud: FastifyRequest<{ Params: http.ParamsPrecio; Body: http.AnulacionDePrecio }>) =>
    this.casos.anular.ejecutar(
      operadorDe(solicitud),
      { precioId: solicitud.params.precioId, motivo: solicitud.body.motivo },
      vistaDeLabores(solicitud),
    );
}
