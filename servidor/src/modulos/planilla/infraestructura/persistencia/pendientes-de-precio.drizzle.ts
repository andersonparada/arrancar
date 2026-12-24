import { and, asc, eq, gte, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type * as puertos from '../../aplicacion/puertos/puertos-de-atencion.js';
import { DIA_ENTERO } from '../../dominio/dias-de-cuadrilla/partes-del-dia.js';
import { asistenciasDelDia, diasDeCuadrilla } from './dias-de-cuadrilla.tablas.js';
import { formasDeLabor, labores } from './labores.tablas.js';
import { revisionesDelDia } from './revisiones-y-borradores-del-dia.tablas.js';
import { renglonesDelDia, tarjetasDelDia } from './tarjetas-del-dia.tablas.js';

const centesimas = (texto: string | null) => (texto === null ? null : aCentavos(texto));
const diezmilesimas = (texto: string) => Math.round(Number(texto) * DIA_ENTERO);

/** Los renglones vigentes de un día vigente que esperan el precio de la forma, desde una fecha. */
const esperanElPrecio = (formaDeLaborId: string, desde: string) =>
  and(
    eq(renglonesDelDia.vigente, true),
    eq(renglonesDelDia.precioPendiente, true),
    eq(renglonesDelDia.usaJornalDeLaPersona, false),
    eq(tarjetasDelDia.formaDeLaborId, formaDeLaborId),
    eq(diasDeCuadrilla.estado, 'vigente'),
    gte(diasDeCuadrilla.fecha, desde),
  );

async function renglonesDe(asistenciaIds: string[]) {
  const r = renglonesDelDia;
  return transaccionEnCurso()
    .select({ renglon: r, forma: formasDeLabor, labor: labores.nombre, peligrosa: labores.peligrosa })
    .from(r)
    .innerJoin(tarjetasDelDia, eq(tarjetasDelDia.id, r.tarjetaId))
    .innerJoin(formasDeLabor, eq(formasDeLabor.id, tarjetasDelDia.formaDeLaborId))
    .innerJoin(labores, eq(labores.id, formasDeLabor.laborId))
    .where(and(inArray(r.asistenciaId, asistenciaIds), eq(r.vigente, true)))
    .orderBy(asc(tarjetasDelDia.orden), asc(r.id));
}

type FilaDeRenglon = Awaited<ReturnType<typeof renglonesDe>>[number];

function aRenglon({ renglon, forma, labor, peligrosa }: FilaDeRenglon): puertos.RenglonDeAsistencia {
  const { id, unidad, usaJornalDeLaPersona, seSumaAlDia, conceptoId } = forma;
  return {
    id: renglon.id,
    formaDeLaborId: id,
    deLaForma: {
      id,
      labor,
      forma: renglon.forma,
      unidad,
      usaJornalDeLaPersona,
      seSumaAlDia,
      conceptoId,
      peligrosa,
    },
    forma: renglon.forma,
    seSumaAlDia,
    parte: diezmilesimas(renglon.parte),
    horas: centesimas(renglon.horas),
    cantidad: centesimas(renglon.cantidad),
    precio: renglon.precio,
    precioDeLaborId: renglon.precioDeLaborId,
    precioPendiente: renglon.precioPendiente,
  };
}

async function revisionesDe(asistenciaIds: string[]) {
  const v = revisionesDelDia;
  return transaccionEnCurso()
    .select({ asistenciaId: v.asistenciaId, causa: v.causa, horas: v.horas })
    .from(v)
    .where(and(inArray(v.asistenciaId, asistenciaIds), eq(v.vigente, true)));
}

function aAsistencia(
  { asistencia, fecha }: { asistencia: typeof asistenciasDelDia.$inferSelect; fecha: string },
  { renglones, revisiones }: { renglones: FilaDeRenglon[]; revisiones: Awaited<ReturnType<typeof revisionesDe>> },
): puertos.AsistenciaPorCompletar {
  const suyas = revisiones.filter((v) => v.asistenciaId === asistencia.id);
  return {
    id: asistencia.id,
    trabajadorId: asistencia.trabajadorId,
    fecha,
    localidadId: asistencia.localidadId,
    conSueldo: asistencia.conSueldo,
    causa: asistencia.causaDelDiaIncompleto,
    trabajada: diezmilesimas(asistencia.parte),
    enDescanso: suyas.some(({ causa }) => causa === 'descanso_o_asueto'),
    horasQueEsperan: suyas.reduce((total, { horas }) => total + (centesimas(horas) ?? 0), 0),
    renglones: renglones.filter((f) => f.renglon.asistenciaId === asistencia.id).map(aRenglon),
  };
}

export class PendientesDePrecioDrizzle implements puertos.PendientesDePrecio {
  visibles(formaDeLaborId: string, desde: string): Promise<puertos.PendienteDePrecio[]> {
    const r = renglonesDelDia;
    const d = diasDeCuadrilla;
    return transaccionEnCurso()
      .select({
        diaId: r.diaId,
        asistenciaId: r.asistenciaId,
        trabajadorId: r.trabajadorId,
        localidadId: r.localidadId,
        fecha: d.fecha,
      })
      .from(r)
      .innerJoin(tarjetasDelDia, eq(tarjetasDelDia.id, r.tarjetaId))
      .innerJoin(d, eq(d.id, r.diaId))
      .where(esperanElPrecio(formaDeLaborId, desde));
  }

  async contar(formaDeLaborId: string, desde: string): Promise<number> {
    const { rows } = await transaccionEnCurso().execute<{ n: number }>(
      sql`select planilla.renglones_sin_precio(${formaDeLaborId}::uuid, ${desde}::date) as n`,
    );
    return rows[0]!.n;
  }

  async tomarDias(diaIds: string[]): Promise<void> {
    if (diaIds.length === 0) return;
    const d = diasDeCuadrilla;
    await transaccionEnCurso()
      .select({ id: d.id })
      .from(d)
      .where(inArray(d.id, [...new Set(diaIds)]))
      .orderBy(asc(d.id))
      .for('update');
  }

  async asistencias(asistenciaIds: string[]): Promise<puertos.AsistenciaPorCompletar[]> {
    if (asistenciaIds.length === 0) return [];
    const a = asistenciasDelDia;
    const filas = await transaccionEnCurso()
      .select({ asistencia: a, fecha: diasDeCuadrilla.fecha })
      .from(a)
      .innerJoin(diasDeCuadrilla, eq(diasDeCuadrilla.id, a.diaId))
      .where(and(inArray(a.id, asistenciaIds), eq(a.vigente, true)));
    const renglones = await renglonesDe(asistenciaIds);
    const revisiones = await revisionesDe(asistenciaIds);
    return filas.map(({ asistencia, fecha }) => aAsistencia({ asistencia, fecha }, { renglones, revisiones }));
  }

  async completar(lista: puertos.RenglonResuelto[]): Promise<void> {
    const tx = transaccionEnCurso();
    for (const { id, precio, precioDeLaborId, novedadId } of lista) {
      await tx
        .update(renglonesDelDia)
        .set({ precio, precioDeLaborId, precioPendiente: false, novedadId })
        .where(eq(renglonesDelDia.id, id));
    }
  }
}
