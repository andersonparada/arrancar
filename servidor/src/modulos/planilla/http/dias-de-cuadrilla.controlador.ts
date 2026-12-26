import type { ListarFaltasPorClasificar } from '../aplicacion/casos-uso/dias-de-cuadrilla/listar-faltas.js';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { contextoDe } from '../../core/compartido/http/contexto-de-la-solicitud.js';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type * as apoyo from '../aplicacion/casos-uso/dias-de-cuadrilla/apoyo-de-la-pantalla.js';
import type * as altas from '../aplicacion/casos-uso/dias-de-cuadrilla/altas-de-apoyo.js';
import type { AnularDiaDeCuadrilla } from '../aplicacion/casos-uso/dias-de-cuadrilla/anular-dia.js';
import type { CorregirDiaDeCuadrilla } from '../aplicacion/casos-uso/dias-de-cuadrilla/corregir-dia.js';
import type { ObtenerDiaDeCuadrilla } from '../aplicacion/casos-uso/dias-de-cuadrilla/ver-el-dia.js';
import type {
  AtenderRevisionDelDia,
  SolicitudDeAtencion,
} from '../aplicacion/casos-uso/dias-de-cuadrilla/atender-revision.js';
import type { ListarPendientesDeDias } from '../aplicacion/casos-uso/dias-de-cuadrilla/listar-pendientes.js';
import type { MarcarSinTrabajo } from '../aplicacion/casos-uso/dias-de-cuadrilla/marcar-sin-trabajo.js';
import type * as borradores from '../aplicacion/casos-uso/dias-de-cuadrilla/borradores.js';
import type { GuardarDiaDeCuadrilla } from '../aplicacion/casos-uso/dias-de-cuadrilla/guardar-dia.js';
import type { PrepararDiaDeCuadrilla } from '../aplicacion/casos-uso/dias-de-cuadrilla/preparar-dia.js';
import type * as esquemas from './dias-de-cuadrilla.esquemas-http.js';
import { vistaDelTrabajadorDe } from './trabajadores.controlador.js';
import type { VerDiasPorAnotar } from '../aplicacion/casos-uso/dias-de-cuadrilla/ver-dias-por-anotar.js';

export interface CasosDeUsoDeDias {
  obtener: ObtenerDiaDeCuadrilla;
  atender: AtenderRevisionDelDia;
  sinTrabajo: MarcarSinTrabajo;
  pendientes: ListarPendientesDeDias;
  faltas: ListarFaltasPorClasificar;
  corregir: CorregirDiaDeCuadrilla;
  anular: AnularDiaDeCuadrilla;
  preparar: PrepararDiaDeCuadrilla;
  guardar: GuardarDiaDeCuadrilla;
  cuadrillas: apoyo.ListarCuadrillasDelDia;
  asuetos: apoyo.ListarAsuetosDeLaSemana;
  sinAnotar: VerDiasPorAnotar;
  personas: apoyo.BuscarPersonasDelDia;
  guardarBorrador: borradores.GuardarBorradorDelDia;
  descartarBorrador: borradores.DescartarBorradorDelDia;
  datosParaLasAltas: altas.DatosParaLasAltasDelDia;
  fueraDelDia: altas.BuscarFueraDelDia;
  posiblesDuplicados: altas.RevisarDuplicadosDelDia;
}

/** Con este permiso, además de anotar el día, se da de alta a quien llegó sin ficha. */
const PERMISO_DE_DAR_DE_ALTA = 'planilla.trabajadores.crear';

type Con<Query = unknown, Body = unknown> = FastifyRequest<{ Querystring: Query; Body: Body }>;
type DeUnDia<Body = unknown> = FastifyRequest<{ Params: { id: string }; Body: Body }>;

const permisosDelDia = (solicitud: FastifyRequest) => ({
  puedeDarDeAlta: contextoDe(solicitud).permisos.has(PERMISO_DE_DAR_DE_ALTA),
  puedeFijarElHorario: contextoDe(solicitud).permisos.has('planilla.horarios-cortos.crear'),
  vista: vistaDelTrabajadorDe(solicitud),
});

function atencionDe(revisionId: string, cuerpo: esquemas.AtencionSolicitada): SolicitudDeAtencion {
  const { motivo } = cuerpo;
  if (cuerpo.atencion === 'pagada_como_extra') return { revisionId, motivo, atencion: cuerpo.atencion };
  if (cuerpo.atencion === 'pagada_con_recargo') {
    return { revisionId, motivo, atencion: cuerpo.atencion, horas: cuerpo.horas ?? null };
  }
  const pago =
    'novedadId' in cuerpo ? { novedadId: cuerpo.novedadId } : { conceptoId: cuerpo.conceptoId, monto: cuerpo.monto };
  return { revisionId, motivo, atencion: cuerpo.atencion, pago };
}

export class DiasDeCuadrillaControlador {
  constructor(private readonly casos: CasosDeUsoDeDias) {}

  faltas = (solicitud: Con<esquemas.ConsultaDeFaltas>) =>
    this.casos.faltas.ejecutar(operadorDe(solicitud), solicitud.query);

  pantalla = (solicitud: Con<esquemas.PantallaSolicitada>) =>
    this.casos.preparar.ejecutar(operadorDe(solicitud), solicitud.query, permisosDelDia(solicitud));

  cuadrillas = (solicitud: Con) => this.casos.cuadrillas.ejecutar(operadorDe(solicitud));

  sinAnotar = (solicitud: Con<esquemas.ConsultaDeDiasPorAnotar>) =>
    this.casos.sinAnotar.ejecutar(operadorDe(solicitud), solicitud.query);

  asuetos = (solicitud: Con<esquemas.ConsultaDeAsuetosDeLaSemana>) =>
    this.casos.asuetos.ejecutar(operadorDe(solicitud), solicitud.query);

  personas = (solicitud: Con<esquemas.ConsultaDePersonasDelDia>) =>
    this.casos.personas.ejecutar(operadorDe(solicitud), solicitud.query);

  guardar = async (solicitud: Con<unknown, esquemas.DiaSolicitado>, respuesta: FastifyReply) => {
    const datos = { solicitud: solicitud.body, permisos: permisosDelDia(solicitud) };
    return respuesta.status(201).send(await this.casos.guardar.ejecutar(operadorDe(solicitud), datos));
  };

  obtener = (solicitud: DeUnDia) => this.casos.obtener.ejecutar(operadorDe(solicitud), solicitud.params.id);

  corregir = (solicitud: DeUnDia<esquemas.CorreccionSolicitada>) =>
    this.casos.corregir.ejecutar(operadorDe(solicitud), {
      diaId: solicitud.params.id,
      solicitud: solicitud.body,
      permisos: permisosDelDia(solicitud),
    });

  anular = (solicitud: DeUnDia<esquemas.AnulacionSolicitada>) =>
    this.casos.anular.ejecutar(operadorDe(solicitud), { diaId: solicitud.params.id, motivo: solicitud.body.motivo });

  pendientes = (solicitud: FastifyRequest) => this.casos.pendientes.ejecutar(operadorDe(solicitud));

  atender = (solicitud: DeUnDia<esquemas.AtencionSolicitada>) =>
    this.casos.atender.ejecutar(operadorDe(solicitud), atencionDe(solicitud.params.id, solicitud.body));

  sinTrabajo = (solicitud: DeUnDia<esquemas.SinTrabajoSolicitado>) =>
    this.casos.sinTrabajo.ejecutar(operadorDe(solicitud), {
      asistenciaId: solicitud.params.id,
      motivo: solicitud.body.motivo,
    });

  guardarBorrador = (solicitud: Con<unknown, esquemas.BorradorSolicitado>) =>
    this.casos.guardarBorrador.ejecutar(operadorDe(solicitud), solicitud.body);

  descartarBorrador = async (solicitud: Con<esquemas.PantallaSolicitada>, respuesta: FastifyReply) => {
    await this.casos.descartarBorrador.ejecutar(operadorDe(solicitud), solicitud.query);
    return respuesta.status(204).send();
  };

  datosParaLasAltas = (solicitud: Con<esquemas.PantallaSolicitada>) =>
    this.casos.datosParaLasAltas.ejecutar(operadorDe(solicitud), solicitud.query);

  fueraDelDia = (solicitud: Con<esquemas.ConsultaDeFueraDelDia>) =>
    this.casos.fueraDelDia.ejecutar(operadorDe(solicitud), solicitud.query);

  posiblesDuplicados = (solicitud: Con<unknown, esquemas.DuplicadosDelDia>) =>
    this.casos.posiblesDuplicados.ejecutar(operadorDe(solicitud), solicitud.body.personas);
}
