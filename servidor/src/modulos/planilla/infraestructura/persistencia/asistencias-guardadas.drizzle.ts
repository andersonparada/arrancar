import { and, asc, eq, inArray } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type * as puertos from '../../aplicacion/puertos/puertos-de-atencion.js';
import { DIA_ENTERO } from '../../dominio/dias-de-cuadrilla/partes-del-dia.js';
import { importeConRecargo } from '../../dominio/dias-de-cuadrilla/pago-con-recargo.js';
import { asistenciasDelDia, diasDeCuadrilla } from './dias-de-cuadrilla.tablas.js';
import { formasDeLabor, labores } from './labores.tablas.js';
import { novedades } from './novedades.tablas.js';
import { revisionesDelDia } from './revisiones-y-borradores-del-dia.tablas.js';
import { renglonesDelDia, tarjetasDelDia } from './tarjetas-del-dia.tablas.js';

const centesimas = (texto: string | null) => (texto === null ? null : aCentavos(texto));
const diezmilesimas = (texto: string) => Math.round(Number(texto) * DIA_ENTERO);

async function renglonesDe(asistenciaIds: string[]) {
  const r = renglonesDelDia;
  return transaccionEnCurso()
    .select({
      renglon: r,
      forma: formasDeLabor,
      labor: labores.nombre,
      peligrosa: labores.peligrosa,
      actividad: labores.actividad,
    })
    .from(r)
    .innerJoin(tarjetasDelDia, eq(tarjetasDelDia.id, r.tarjetaId))
    .innerJoin(formasDeLabor, eq(formasDeLabor.id, tarjetasDelDia.formaDeLaborId))
    .innerJoin(labores, eq(labores.id, formasDeLabor.laborId))
    .where(and(inArray(r.asistenciaId, asistenciaIds), eq(r.vigente, true)))
    .orderBy(asc(tarjetasDelDia.orden), asc(r.id));
}

type FilaDeRenglon = Awaited<ReturnType<typeof renglonesDe>>[number];

function aRenglon({ renglon, forma, labor, peligrosa, actividad }: FilaDeRenglon): puertos.RenglonDeAsistencia {
  const { id, unidad, usaJornalDeLaPersona, seSumaAlDia, conceptoId } = forma;
  const comun = { seSumaAlDia, forma: renglon.forma };
  return {
    ...comun,
    id: renglon.id,
    formaDeLaborId: id,
    deLaForma: { ...comun, id, labor, unidad, usaJornalDeLaPersona, conceptoId, peligrosa },
    parte: diezmilesimas(renglon.parte),
    horas: centesimas(renglon.horas),
    cantidad: centesimas(renglon.cantidad),
    precio: renglon.precio,
    precioDeLaborId: renglon.precioDeLaborId,
    precioPendiente: renglon.precioPendiente,
    actividad,
  };
}

/** Las revisiones vigentes con la novedad con que se atendieron. */
async function revisionesDe(asistenciaIds: string[]) {
  const v = revisionesDelDia;
  return transaccionEnCurso()
    .select({
      asistenciaId: v.asistenciaId,
      causa: v.causa,
      horas: v.horas,
      atencion: v.atencion,
      precio: novedades.precio,
      monto: novedades.monto,
      cantidad: novedades.cantidad,
    })
    .from(v)
    .leftJoin(novedades, and(eq(novedades.id, v.novedadId), eq(novedades.estado, 'vigente')))
    .where(and(inArray(v.asistenciaId, asistenciaIds), eq(v.vigente, true)));
}

const aRevision = (v: Awaited<ReturnType<typeof revisionesDe>>[number]) => ({
  causa: v.causa,
  horas: centesimas(v.horas),
  atencion: v.atencion,
  precio: v.precio,
  monto: montoPagado(v),
});

/** Lo pagado aparte es su monto; con recargo, lo que dan sus horas al precio guardado (para el costo estimado). */
function montoPagado(v: Awaited<ReturnType<typeof revisionesDe>>[number]): number | null {
  if (v.atencion !== 'pagada_con_recargo') return centesimas(v.monto);
  return v.precio === null || v.cantidad === null ? null : importeConRecargo(v.precio, aCentavos(v.cantidad));
}

interface FilaDeAsistencia {
  asistencia: typeof asistenciasDelDia.$inferSelect;
  fecha: string;
  horasCortas: string | null;
}

function aAsistencia(
  { asistencia, fecha, horasCortas }: FilaDeAsistencia,
  { renglones, revisiones }: { renglones: FilaDeRenglon[]; revisiones: Awaited<ReturnType<typeof revisionesDe>> },
): puertos.AsistenciaPorCompletar {
  const suyas = revisiones.filter((v) => v.asistenciaId === asistencia.id);
  return {
    id: asistencia.id,
    diaId: asistencia.diaId,
    trabajadorId: asistencia.trabajadorId,
    fecha,
    localidadId: asistencia.localidadId,
    conSueldo: asistencia.conSueldo,
    horasCortas: asistencia.parteDeLaJornada === null ? null : centesimas(horasCortas),
    porHoraSoloMinimo: asistencia.porHoraSoloMinimo,
    causa: asistencia.causaDelDiaIncompleto,
    trabajada: diezmilesimas(asistencia.parte),
    enDescanso: suyas.some(({ causa }) => causa === 'descanso_o_asueto'),
    horasQueEsperan: suyas.reduce((total, { horas }) => total + (centesimas(horas) ?? 0), 0),
    horasExtra: centesimas(asistencia.horasExtra),
    revisiones: suyas.map(aRevision),
    renglones: renglones.filter((f) => f.renglon.asistenciaId === asistencia.id).map(aRenglon),
  };
}

/** Lo vigente de esas asistencias, con sus labores en el orden de las tarjetas: tres consultas, sean cuantas sean. */
export async function asistenciasGuardadas(asistenciaIds: string[]): Promise<puertos.AsistenciaPorCompletar[]> {
  if (asistenciaIds.length === 0) return [];
  const a = asistenciasDelDia;
  const filas = await transaccionEnCurso()
    .select({ asistencia: a, fecha: diasDeCuadrilla.fecha, horasCortas: diasDeCuadrilla.horasDelDiaCorto })
    .from(a)
    .innerJoin(diasDeCuadrilla, eq(diasDeCuadrilla.id, a.diaId))
    .where(and(inArray(a.id, asistenciaIds), eq(a.vigente, true)));
  const renglones = await renglonesDe(asistenciaIds);
  const revisiones = await revisionesDe(asistenciaIds);
  return filas.map((fila) => aAsistencia(fila, { renglones, revisiones }));
}
