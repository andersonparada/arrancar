import { and, desc, eq, isNull, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type * as puertos from '../../aplicacion/puertos/puertos-de-horarios-cortos.js';
import { diasDeCuadrilla } from './dias-de-cuadrilla.tablas.js';
import { horariosCortos } from './horarios-cortos.tablas.js';

const COLUMNAS = {
  id: horariosCortos.id,
  cuadrillaId: horariosCortos.cuadrillaId,
  diaDeLaSemana: horariosCortos.diaDeLaSemana,
  modo: horariosCortos.modo,
  horas: horariosCortos.horas,
  vigenteDesde: horariosCortos.vigenteDesde,
  motivo: horariosCortos.motivo,
  estado: horariosCortos.estado,
  motivoDeAnulacion: horariosCortos.motivoDeAnulacion,
};

export class RepositorioDeHorariosCortosDrizzle implements puertos.RepositorioDeHorariosCortos {
  listar(cuadrillaId: string | null): Promise<puertos.HorarioCortoGuardado[]> {
    const t = horariosCortos;
    const suyos = cuadrillaId ? or(isNull(t.cuadrillaId), eq(t.cuadrillaId, cuadrillaId)) : isNull(t.cuadrillaId);
    return transaccionEnCurso().select(COLUMNAS).from(t).where(suyos).orderBy(desc(t.vigenteDesde), desc(t.creadoEn));
  }

  async buscar(id: string): Promise<puertos.HorarioCortoGuardado | null> {
    const [fila] = await transaccionEnCurso().select(COLUMNAS).from(horariosCortos).where(eq(horariosCortos.id, id));
    return fila ?? null;
  }

  async agregar(horario: puertos.HorarioCortoNuevo): Promise<void> {
    await transaccionEnCurso().insert(horariosCortos).values(horario);
  }

  async anular(id: string, { usuarioId, motivo }: { usuarioId: string; motivo: string }): Promise<void> {
    await transaccionEnCurso()
      .update(horariosCortos)
      .set({ estado: 'anulado', anuladoEn: new Date(), anuladoPor: usuarioId, motivoDeAnulacion: motivo })
      .where(eq(horariosCortos.id, id));
  }

  async diasAnotados({
    cuadrillaId,
    diaDeLaSemana,
    desde,
  }: Parameters<puertos.RepositorioDeHorariosCortos['diasAnotados']>[0]): Promise<number> {
    const d = diasDeCuadrilla;
    const [fila] = await transaccionEnCurso()
      .select({ cuantos: sql<number>`count(*)::int` })
      .from(d)
      .where(
        and(
          eq(d.estado, 'vigente'),
          sql`${d.fecha} >= ${desde}`,
          sql`extract(isodow from ${d.fecha}) = ${diaDeLaSemana}`,
          cuadrillaId ? eq(d.cuadrillaId, cuadrillaId) : undefined,
        ),
      );
    return fila!.cuantos;
  }
}
