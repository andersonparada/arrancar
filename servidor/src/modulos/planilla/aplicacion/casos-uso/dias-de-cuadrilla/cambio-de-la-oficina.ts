import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import * as errores from '../../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import type { AvisoDelDia, RespuestaDeDia } from '../../dto/dia-de-cuadrilla.dto.js';
import type { CondicionDelDia } from '../../puertos/puertos-de-dias.js';
import { tomarPlanillas } from './anotar-el-dia.js';
import { avisosDePlanillas } from './avisos-del-dia.js';
import { RECURSO_DE_DIAS } from './corregir-dia.js';
import type { DependenciasDeAtencion } from './dependencias-de-dias.js';
import { enPlanillaPorPersona, leerDia, type DiaLeido } from './dia-por-cambiar.js';
import { proyectarDia } from './ver-el-dia.js';

export interface DiaDeLaOficina {
  leido: DiaLeido;
  condicion: CondicionDelDia;
  trabajadorId: string;
  nombre: string;
  /** Lo que se cierra con la auditoría y los avisos. */
  cerrar(motivo: string): Promise<RespuestaDeDia>;
}

interface Abierto {
  operador: Operador;
  leido: DiaLeido;
  antes: unknown;
  avisos: AvisoDelDia[];
}

async function cerrar(
  { correccion, auditoria }: DependenciasDeAtencion,
  { leido, antes, avisos }: Abierto,
  motivo: string,
): Promise<RespuestaDeDia> {
  const { id, version } = leido.dia;
  await correccion.avanzar(leido.dia);
  const registro = { recurso: RECURSO_DE_DIAS, registroId: id, accion: 'confirmar' as const };
  await auditoria.registrar({ ...registro, motivo, anterior: antes });
  return { diaId: id, version: version + 1, avisos, labores: [] };
}

/**
 * Toma el día, las planillas de su fecha y a la persona, en el orden de siempre. La versión del día sube al cerrar: una
 * corrección abierta antes no pisa lo que la oficina hizo.
 * @throws RecursoNoEncontrado, DiaNoSePuedeGuardar
 */
export async function abrirParaLaOficina(
  dependencias: DependenciasDeAtencion,
  operador: Operador,
  { diaId, asistenciaId }: { diaId: string; asistenciaId: (leido: DiaLeido) => string | undefined },
): Promise<DiaDeLaOficina> {
  const leido = await leerDia(dependencias, diaId, { paraCambiar: true });
  if (leido.dia.estado !== 'vigente') throw errores.diaAnulado();
  const suya = asistenciaId(leido);
  const asistencia = leido.detalle.asistencias.find(({ id }) => id === suya);
  const nombre = asistencia && leido.nombres.get(asistencia.trabajadorId)?.nombre;
  if (!asistencia || nombre === undefined) throw new RecursoNoEncontrado('La persona de ese día');
  const { trabajadorId } = asistencia;
  const { fecha, grupoDePagoId: grupoDelDia } = leido.dia;
  const planillas = await tomarPlanillas(dependencias, { ids: [trabajadorId], fecha, grupoDelDia });
  await dependencias.novedades.bloquearPersonas([trabajadorId]);
  const condicion = (await dependencias.consultas.condiciones([trabajadorId], fecha)).get(trabajadorId);
  if (!condicion) throw errores.personaSinCondicion(nombre, fecha);
  const pagos = await dependencias.correccion.pagos(diaId);
  const antes = proyectarDia(leido, enPlanillaPorPersona(leido, pagos));
  const abierto = { operador, leido, antes, avisos: avisosDePlanillas({ planillas }) };
  return { leido, condicion, trabajadorId, nombre, cerrar: (motivo) => cerrar(dependencias, abierto, motivo) };
}
