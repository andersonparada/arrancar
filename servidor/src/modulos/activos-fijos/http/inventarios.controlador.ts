import type { FastifyReply, FastifyRequest } from 'fastify';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { AbrirInventario } from '../aplicacion/casos-uso/inventarios/abrir-inventario.js';
import type { AnularInventario } from '../aplicacion/casos-uso/inventarios/anular-inventario.js';
import type { CerrarInventario } from '../aplicacion/casos-uso/inventarios/cerrar-inventario.js';
import type {
  ListarInventarios,
  ObtenerInventario,
} from '../aplicacion/casos-uso/inventarios/consultas-de-inventarios.js';
import type { ContarActivo } from '../aplicacion/casos-uso/inventarios/contar-activo.js';
import type { RegistrarSobrante } from '../aplicacion/casos-uso/inventarios/registrar-sobrante.js';
import type {
  AnulacionDeInventarioSolicitada,
  CierreSolicitadoHttp,
  ConteoSolicitado,
  FiltrosDeInventarios,
  InventarioSolicitado,
  ParamsInventario,
  SobranteSolicitado,
} from './inventarios.esquemas-http.js';

export interface CasosDeUsoDeInventarios {
  abrir: AbrirInventario;
  contar: ContarActivo;
  registrarSobrante: RegistrarSobrante;
  cerrar: CerrarInventario;
  anular: AnularInventario;
  listar: ListarInventarios;
  obtener: ObtenerInventario;
}

type ConParams<Cuerpo> = FastifyRequest<{ Params: ParamsInventario; Body: Cuerpo }>;

/** Traduce las peticiones HTTP del inventario físico a casos de uso; no contiene reglas de negocio. */
export class InventariosControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeInventarios) {}

  listar = (solicitud: FastifyRequest<{ Querystring: FiltrosDeInventarios }>) =>
    this.casosDeUso.listar.ejecutar(operadorDe(solicitud), { estado: solicitud.query.estado ?? undefined });

  obtener = (solicitud: FastifyRequest<{ Params: ParamsInventario }>) =>
    this.casosDeUso.obtener.ejecutar(operadorDe(solicitud), solicitud.params.id);

  abrir = async (solicitud: FastifyRequest<{ Body: InventarioSolicitado }>, respuesta: FastifyReply) => {
    const inventario = await this.casosDeUso.abrir.ejecutar(operadorDe(solicitud), {
      ...solicitud.body,
      fechaDeInicio: solicitud.body.fechaDeInicio ?? undefined,
    });
    return respuesta.status(201).send(inventario);
  };

  contar = (solicitud: ConParams<ConteoSolicitado>) =>
    this.casosDeUso.contar.ejecutar(operadorDe(solicitud), { ...solicitud.body, inventarioId: solicitud.params.id });

  registrarSobrante = async (solicitud: ConParams<SobranteSolicitado>, respuesta: FastifyReply) => {
    const sobrante = await this.casosDeUso.registrarSobrante.ejecutar(operadorDe(solicitud), {
      ...solicitud.body,
      inventarioId: solicitud.params.id,
    });
    return respuesta.status(201).send(sobrante);
  };

  cerrar = (solicitud: ConParams<CierreSolicitadoHttp>) =>
    this.casosDeUso.cerrar.ejecutar(operadorDe(solicitud), {
      inventarioId: solicitud.params.id,
      confirmarPendientes: solicitud.body.confirmarPendientes,
    });

  anular = (solicitud: ConParams<AnulacionDeInventarioSolicitada>) =>
    this.casosDeUso.anular.ejecutar(operadorDe(solicitud), {
      inventarioId: solicitud.params.id,
      motivo: solicitud.body.motivo,
    });
}
