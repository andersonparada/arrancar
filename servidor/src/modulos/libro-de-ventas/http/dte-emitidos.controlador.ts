import type { FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import { leerArchivoConNombre } from '../../core/intercambio/http/leer-archivo-de-excel.js';
import type { CompletarDteEmitidos } from '../aplicacion/casos-uso/bandeja/completar-dte-emitidos.js';
import type {
  DescartarDteEmitidos,
  RestaurarDteEmitido,
} from '../aplicacion/casos-uso/bandeja/descartar-y-restaurar-dte-emitidos.js';
import type { ApartarCupo } from '../aplicacion/casos-uso/bandeja/confirmador-de-fila.js';
import type { ImportarDteEmitidos } from '../aplicacion/casos-uso/bandeja/importar-dte-emitidos.js';
import type { ListarDteEmitidos } from '../aplicacion/casos-uso/bandeja/listar-dte-emitidos.js';
import type { RegistrarDteEmitidos } from '../aplicacion/casos-uso/bandeja/registrar-dte-emitidos.js';
import type {
  CompletarDteEmitidosSolicitado,
  DescartarDteEmitidosSolicitado,
  FiltroDeDteEmitidosSolicitado,
  ParamsDeDte,
  RegistrarDteEmitidosSolicitado,
} from './dte-emitidos.esquemas-http.js';

export interface CasosDeUsoDeDteEmitidos {
  listar: ListarDteEmitidos;
  completar: CompletarDteEmitidos;
  registrar: RegistrarDteEmitidos;
  descartar: DescartarDteEmitidos;
  restaurar: RestaurarDteEmitido;
  importar: ImportarDteEmitidos;
}

const PERMISO_DE_CREAR_CLIENTES = 'clientes.crear';

/** Traduce las peticiones HTTP a casos de uso de la bandeja de DTE emitidos; no contiene reglas de negocio. */
export class DteEmitidosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDteEmitidos) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltroDeDteEmitidosSolicitado }>) => {
    const { pagina, limite, ...filtro } = solicitud.query;
    return this.casosDeUso.listar.ejecutar(operadorDe(solicitud), filtro, { pagina, limite });
  };

  completar = async (solicitud: FastifyRequest<{ Body: CompletarDteEmitidosSolicitado }>) => ({
    elementos: await this.casosDeUso.completar.ejecutar(operadorDe(solicitud), solicitud.body),
  });

  registrar = (solicitud: FastifyRequest<{ Body: RegistrarDteEmitidosSolicitado }>, apartarCupo: ApartarCupo) =>
    this.casosDeUso.registrar.ejecutar(operadorDe(solicitud), {
      apartarCupo,
      ...solicitud.body,
      puedeCrearClientes: contextoDe(solicitud).permisos.has(PERMISO_DE_CREAR_CLIENTES),
    });

  descartar = async (solicitud: FastifyRequest<{ Body: DescartarDteEmitidosSolicitado }>) => ({
    elementos: await this.casosDeUso.descartar.ejecutar(operadorDe(solicitud), solicitud.body),
  });

  restaurar = (solicitud: FastifyRequest<{ Params: ParamsDeDte }>) =>
    this.casosDeUso.restaurar.ejecutar(operadorDe(solicitud), solicitud.params.dteId);

  importar = async (solicitud: FastifyRequest) => {
    const { contenido, nombre } = await leerArchivoConNombre(solicitud);
    return this.casosDeUso.importar.ejecutar(operadorDe(solicitud), { archivo: contenido, nombreDelArchivo: nombre });
  };
}
