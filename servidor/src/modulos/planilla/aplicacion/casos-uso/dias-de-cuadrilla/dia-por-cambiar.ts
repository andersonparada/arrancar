import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import * as errores from '../../../dominio/dias-de-cuadrilla/errores-de-dia.js';
import type * as puertos from '../../puertos/puertos-de-correccion-de-dias.js';
import { tomarPlanillas } from './anotar-el-dia.js';
import type { DependenciasDeCorreccion } from './dependencias-de-dias.js';

export interface DiaLeido {
  dia: puertos.DiaGuardado;
  detalle: puertos.DetalleDelDia;
  /** Solo de quienes el usuario ve. */
  nombres: Map<string, { nombre: string; codigo: string }>;
  personasQueNoVe: number;
}

/** El día y lo vigente de él. @throws RecursoNoEncontrado si no existe o el usuario no lo ve. */
export async function leerDia(
  { correccion, consultas }: DependenciasDeCorreccion,
  diaId: string,
  opciones = { paraCambiar: false },
): Promise<DiaLeido> {
  const dia = await correccion.buscar(diaId, opciones);
  if (!dia) throw new RecursoNoEncontrado('El día');
  const detalle = await correccion.detalle(diaId);
  const nombres = await consultas.nombres(detalle.asistencias.map(({ trabajadorId }) => trabajadorId));
  const personasQueNoVe = (await correccion.personasDelDia(diaId)) - nombres.size;
  return { dia, detalle, nombres, personasQueNoVe };
}

/** Tomado para cambiarlo: vigente y sin nadie oculto, que se tomaría por retirado y su trabajo se borraría. */
export async function diaParaCambiar(dependencias: DependenciasDeCorreccion, diaId: string): Promise<DiaLeido> {
  const leido = await leerDia(dependencias, diaId, { paraCambiar: true });
  if (leido.dia.estado !== 'vigente') throw errores.diaAnulado();
  if (leido.personasQueNoVe > 0) throw errores.diaFueraDeAlcance();
  return leido;
}

/** Toma las planillas de la fecha y después a las personas, y dice qué paga a cada quien. */
export async function tomarAlDia(
  dependencias: DependenciasDeCorreccion,
  { dia, detalle }: DiaLeido,
  otras: string[] = [],
) {
  const ids = [...new Set([...detalle.asistencias.map(({ trabajadorId }) => trabajadorId), ...otras])];
  const { fecha, grupoDePagoId: grupoDelDia } = dia;
  const planillas = await tomarPlanillas(dependencias, { ids, fecha, grupoDelDia });
  await dependencias.novedades.bloquearPersonas(ids);
  return { planillas, pagos: await dependencias.correccion.pagos(dia.id) };
}

/** La planilla que tomó a cada persona (por `trabajadorId`). */
export function enPlanillaPorPersona(
  { detalle }: DiaLeido,
  pagos: puertos.PagoDelDia[],
): Map<string, errores.PlanillaQueLaTomo> {
  const deQuien = new Map(detalle.asistencias.map(({ id, trabajadorId }) => [id, trabajadorId]));
  return new Map(
    pagos.flatMap(({ asistenciaId, planilla }) => (planilla ? [[deQuien.get(asistenciaId)!, planilla] as const] : [])),
  );
}

/** @throws DiaNoSePuedeGuardar con el nombre y el período de la primera persona que ya está en una planilla. */
export function exigirSinPlanilla(
  { nombres }: DiaLeido,
  { tomadas, enPlanilla }: { tomadas: string[]; enPlanilla: Map<string, errores.PlanillaQueLaTomo> },
): void {
  const [primera] = tomadas;
  if (primera === undefined) return;
  throw errores.personaEnPlanilla(nombres.get(primera)!.nombre, enPlanilla.get(primera)!);
}

/** Anula las novedades que nacieron de quienes dejan de valer. */
export async function anularSusNovedades(
  { correccion }: DependenciasDeCorreccion,
  pagos: puertos.PagoDelDia[],
  asistencias: ReadonlySet<string>,
): Promise<void> {
  const ids = pagos.filter((p) => p.delDia && asistencias.has(p.asistenciaId)).map(({ novedadId }) => novedadId);
  const unicas = [...new Set(ids)];
  if ((await correccion.anularNovedades(unicas)) !== unicas.length) throw errores.diaFueraDeAlcance();
}
