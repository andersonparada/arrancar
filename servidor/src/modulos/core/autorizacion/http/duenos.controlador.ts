import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe, operadorDeSoporteDe } from '../../compartido/http/operador-de-la-solicitud.js';
import type { ListarDuenosDeLaEmpresa } from '../aplicacion/casos-uso/duenos/listar-duenos-de-la-empresa.js';
import type { ListarDuenos } from '../aplicacion/casos-uso/duenos/listar-duenos.js';
import type { ListarEmpresasDeLaCuenta } from '../aplicacion/casos-uso/duenos/listar-empresas-de-la-cuenta.js';
import type { NombrarDueno } from '../aplicacion/casos-uso/duenos/nombrar-dueno.js';
import type { RetirarDueno } from '../aplicacion/casos-uso/duenos/retirar-dueno.js';
import type {
  NombramientoSolicitado,
  ParamsDeCuenta,
  ParamsDeDueno,
  ParamsDeEmpresa,
  RetiroSolicitado,
} from './duenos.esquemas-http.js';

export interface CasosDeUsoDeDuenos {
  empresas: ListarEmpresasDeLaCuenta;
  listar: ListarDuenos;
  nombrar: NombrarDueno;
  retirar: RetirarDueno;
  deLaEmpresa: ListarDuenosDeLaEmpresa;
}

type ConEmpresa = FastifyRequest<{ Params: ParamsDeEmpresa }>;
type ConNombramiento = FastifyRequest<{ Params: ParamsDeEmpresa; Body: NombramientoSolicitado }>;
type ConRetiro = FastifyRequest<{ Params: ParamsDeDueno; Body: RetiroSolicitado }>;

export class DuenosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeDuenos) {}

  empresas = (solicitud: FastifyRequest<{ Params: ParamsDeCuenta }>) =>
    this.casosDeUso.empresas.ejecutar(solicitud.params.cuentaId);

  listar = (solicitud: ConEmpresa) => this.casosDeUso.listar.ejecutar(operadorDeSoporteDe(solicitud), solicitud.params);

  nombrar = async (solicitud: ConNombramiento, respuesta: FastifyReply) => {
    const nombramiento = { ...solicitud.params, ...solicitud.body };
    const creado = await this.casosDeUso.nombrar.ejecutar(operadorDeSoporteDe(solicitud), nombramiento);
    return respuesta.status(201).send(creado);
  };

  retirar = async (solicitud: ConRetiro, respuesta: FastifyReply) => {
    const retiro = { ...solicitud.params, ...solicitud.body };
    await this.casosDeUso.retirar.ejecutar(operadorDeSoporteDe(solicitud), retiro);
    return respuesta.status(204).send();
  };

  deLaEmpresa = (solicitud: FastifyRequest) => this.casosDeUso.deLaEmpresa.ejecutar(operadorDe(solicitud));
}
