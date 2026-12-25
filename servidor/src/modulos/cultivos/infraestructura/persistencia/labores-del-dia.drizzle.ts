import { and, asc, eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { numeroDeLabor } from '../../dominio/labor-del-dia.js';
import type * as puertos from '../../aplicacion/puertos/labores-del-dia.js';
import { aplicaciones } from './aplicaciones.tablas.js';
import { ciclosParaLaFecha } from './ciclos-para-labores.drizzle.js';
import { ciclos } from './ciclos.tablas.js';
import { laborConJornalesDeCultivos } from './jornales-repetidos.drizzle.js';
import { labores } from './labores.tablas.js';
import { tiposDeLabor } from './tipos-de-labor.tablas.js';
import { trabajadoresDeLabor } from './trabajadores-de-labor.tablas.js';

/** Las labores de origen `planilla`: se escriben con la seguridad por fila de quien anota el día. */
export class LaboresDelDiaDrizzle implements puertos.LaboresDelDia {
  ciclosParaLaFecha(localidadId: string, fecha: string): Promise<puertos.CicloAbiertoDeLaFinca[]> {
    return ciclosParaLaFecha(localidadId, fecha);
  }

  async tomarCiclo(cicloId: string): Promise<{ nombre: string; fechaDeCierre: string | null } | null> {
    const columnas = { nombre: ciclos.nombre, fechaDeCierre: ciclos.fechaDeCierre, estado: ciclos.estado };
    const consulta = () => transaccionEnCurso().select(columnas).from(ciclos).where(eq(ciclos.id, cicloId));
    const [visto] = await consulta();
    if (!visto) return null;
    const [tomado] = await consulta().for(visto.estado === 'planificado' ? 'update' : 'share');
    return tomado ?? null;
  }

  async tiposEnlazados(): Promise<Map<string, { tipoDeLaborId: string; rubroId: string }>> {
    const t = tiposDeLabor;
    const filas = await transaccionEnCurso()
      .select({ labor: t.laborDePlanillaId, tipoDeLaborId: t.id, rubroId: t.rubroId })
      .from(t)
      .where(and(eq(t.activo, true), isNotNull(t.laborDePlanillaId)));
    return new Map(filas.map(({ labor, ...tipo }) => [labor!, tipo]));
  }

  async agregar(nuevas: puertos.LaborDelDiaNueva[]): Promise<void> {
    await transaccionEnCurso()
      .insert(labores)
      .values(nuevas.map((n) => ({ ...n, origenDeJornales: 'planilla' as const, costoDeJornales: '0' })));
  }

  async agregarGente(
    { id, empresaId, localidadId }: { id: string; empresaId: string; localidadId: string },
    gente: puertos.GenteDeLaLabor[],
  ): Promise<void> {
    if (gente.length === 0) return;
    const filas = gente.map(({ trabajadorId, nombre, parte, horas, unidades }) => ({
      empresaId,
      laborId: id,
      localidadId,
      trabajadorId,
      nombre: nombre.slice(0, 120).trim(),
      parte,
      horas,
      unidades,
      jornales: parte,
      monto: '0',
    }));
    await transaccionEnCurso().insert(trabajadoresDeLabor).values(filas);
  }

  async vigentes(tarjetaIds: string[]): Promise<puertos.LaborDelDiaGuardada[]> {
    const l = labores;
    const filas = await transaccionEnCurso()
      .select({
        id: l.id,
        laborDelDiaId: l.laborDelDiaId,
        cicloId: l.cicloId,
        localidadId: l.localidadId,
        fecha: l.fecha,
      })
      .from(l)
      .where(and(inArray(l.laborDelDiaId, tarjetaIds), eq(l.estado, 'vigente')))
      .orderBy(asc(l.id))
      .for('update');
    return filas.map((f) => ({ ...f, laborDelDiaId: f.laborDelDiaId! }));
  }

  async genteVigente(laborId: string): Promise<puertos.RenglonDeGente[]> {
    const t = trabajadoresDeLabor;
    const filas = await transaccionEnCurso()
      .select({
        id: t.id,
        trabajadorId: t.trabajadorId,
        nombre: t.nombre,
        parte: t.parte,
        horas: t.horas,
        unidades: t.unidades,
      })
      .from(t)
      .where(and(eq(t.laborId, laborId), eq(t.vigente, true)));
    return filas.map((f) => ({ ...f, trabajadorId: f.trabajadorId!, parte: f.parte! }));
  }

  async darDeBajaGente(renglonIds: string[]): Promise<void> {
    if (renglonIds.length === 0) return;
    await transaccionEnCurso()
      .update(trabajadoresDeLabor)
      .set({ vigente: false })
      .where(inArray(trabajadoresDeLabor.id, renglonIds));
  }

  async recalcular(laborId: string): Promise<void> {
    await transaccionEnCurso().execute(sql`select cultivos.recalcular_gente_de_labor(${laborId}::uuid)`);
  }

  async anular(laborId: string, { fecha, motivo }: { fecha: string; motivo: string }): Promise<void> {
    await transaccionEnCurso()
      .update(labores)
      .set({
        estado: 'anulada',
        fechaDeAnulacion: fecha,
        motivoDeAnulacion: motivo,
        anuladoEn: new Date(),
        anuladoPor: sql`${deLaTransaccion.usuario()}`,
      })
      .where(eq(labores.id, laborId));
  }

  async pasarAplicaciones(anterior: string, nueva: string): Promise<void> {
    await transaccionEnCurso().execute(
      sql`select cultivos.pasar_aplicaciones_de_labor(${anterior}::uuid, ${nueva}::uuid)`,
    );
  }

  async aplicacionesDe(laborIds: string[]): Promise<string[]> {
    const a = aplicaciones;
    const filas = await transaccionEnCurso()
      .select({ anio: a.anio, numero: a.numero })
      .from(a)
      .where(and(inArray(a.laborId, laborIds), eq(a.estado, 'vigente')))
      .orderBy(asc(a.anio), asc(a.numero));
    return filas.map(({ anio, numero }) => numeroDeLabor(anio, numero));
  }

  async conJornalesDeCultivos(localidadId: string, fecha: string): Promise<string[]> {
    const l = labores;
    const filas = await transaccionEnCurso()
      .select({ anio: l.anio, numero: l.numero })
      .from(l)
      .where(and(eq(l.localidadId, localidadId), eq(l.fecha, fecha), laborConJornalesDeCultivos(l)))
      .orderBy(asc(l.anio), asc(l.numero));
    return filas.map(({ anio, numero }) => numeroDeLabor(anio, numero));
  }
}
