import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { esquemaParamsDeUsuario } from '../../core/compartido/http/esquemas-comunes.js';
import { proteger } from '../../core/compartido/http/guardias.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import { operadorParaAsignar } from '../../core/compartido/http/operador-para-asignar.js';
import type {
  ListarGruposParaAsignar,
  ListarUsuariosDeGrupo,
  ListarUsuariosParaAccesos,
  ObtenerAccesosDeUsuario,
} from '../aplicacion/casos-uso/accesos/consultas-de-accesos.js';
import type { ReemplazarAccesosDeUsuario } from '../aplicacion/casos-uso/accesos/reemplazar-accesos-de-usuario.js';
import { esquemaParamsGrupoDePago, type ParamsGrupoDePago } from './grupos-de-pago.esquemas-http.js';

/** El conjunto final de grupos de pago del usuario. */
const esquemaAccesosDeUsuario = z.object({ grupoIds: z.array(z.uuid()).max(5000) });

type ParamsUsuario = z.infer<typeof esquemaParamsDeUsuario>;
type AccesosSolicitados = z.infer<typeof esquemaAccesosDeUsuario>;

export interface CasosDeUsoDeAccesos {
  listarGrupos: ListarGruposParaAsignar;
  listarUsuarios: ListarUsuariosParaAccesos;
  obtenerAccesos: ObtenerAccesosDeUsuario;
  reemplazarAccesos: ReemplazarAccesosDeUsuario;
  listarUsuariosDeGrupo: ListarUsuariosDeGrupo;
}

const RECURSO = 'planilla.grupos-de-pago';
const paraAsignar = (solicitud: FastifyRequest) => operadorParaAsignar(solicitud, RECURSO);

/** Traduce las peticiones de la ventana de accesos; solo estas usan el operador «para asignar». */
export class AccesosAGruposControlador {
  constructor(private readonly casos: CasosDeUsoDeAccesos) {}

  listarGrupos = (solicitud: FastifyRequest) => this.casos.listarGrupos.ejecutar(paraAsignar(solicitud));

  listarUsuarios = (solicitud: FastifyRequest) => this.casos.listarUsuarios.ejecutar(paraAsignar(solicitud));

  obtenerAccesos = (solicitud: FastifyRequest<{ Params: ParamsUsuario }>) =>
    this.casos.obtenerAccesos.ejecutar(paraAsignar(solicitud), solicitud.params.usuarioId);

  reemplazarAccesos = async (solicitud: FastifyRequest<{ Params: ParamsUsuario; Body: AccesosSolicitados }>) => ({
    grupoIds: await this.casos.reemplazarAccesos.ejecutar(paraAsignar(solicitud), {
      usuarioId: solicitud.params.usuarioId,
      grupoIds: solicitud.body.grupoIds,
    }),
  });

  /** Para la ficha: con el operador normal, así solo se abre para grupos que el usuario ve. */
  usuariosDeGrupo = (solicitud: FastifyRequest<{ Params: ParamsGrupoDePago }>) =>
    this.casos.listarUsuariosDeGrupo.ejecutar(operadorDe(solicitud), solicitud.params.grupoDePagoId);
}

const RUTA = '/planilla/grupos-de-pago';
const etiquetas = ['Planilla'];

/** La ventana de accesos: todas las rutas exigen `planilla.grupos-de-pago.asignar`. */
export function rutasAccesosAGrupos(controlador: AccesosAGruposControlador): FastifyPluginAsyncZod {
  return async (app) => {
    const asignar = proteger({ permiso: 'planilla.grupos-de-pago.asignar' });
    const sinParametros = { schema: { tags: etiquetas }, preHandler: asignar };
    const conUsuario = { tags: etiquetas, params: esquemaParamsDeUsuario };

    app.get(`${RUTA}/accesos/grupos`, { ...sinParametros, handler: controlador.listarGrupos });
    app.get(`${RUTA}/accesos/usuarios`, { ...sinParametros, handler: controlador.listarUsuarios });
    app.get(`${RUTA}/accesos/:usuarioId`, {
      schema: conUsuario,
      preHandler: asignar,
      handler: controlador.obtenerAccesos,
    });
    app.put(`${RUTA}/accesos/:usuarioId`, {
      schema: { ...conUsuario, body: esquemaAccesosDeUsuario },
      preHandler: asignar,
      handler: controlador.reemplazarAccesos,
    });
    app.get(`${RUTA}/:grupoDePagoId/usuarios`, {
      schema: { tags: etiquetas, params: esquemaParamsGrupoDePago },
      preHandler: asignar,
      handler: controlador.usuariosDeGrupo,
    });
  };
}
