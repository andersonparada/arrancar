import { and, desc, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { ModoDeBloqueo } from '../../aplicacion/puertos/puertos-de-cajas.js';
import type { RepositorioDeTurnos } from '../../aplicacion/puertos/puertos-de-turnos.js';
import type { FotoDeCierre } from '../../dominio/foto-de-cierre.js';
import { Turno } from '../../dominio/turno.js';
import { turnos } from './turnos.tablas.js';

const BLOQUEO_POR_MODO = { actualizar: 'update', compartir: 'share' } as const;

const aEntidad = (fila: typeof turnos.$inferSelect): Turno =>
  Turno.reconstruir({
    id: Identificador.desde(fila.id),
    empresaId: Identificador.desde(fila.empresaId),
    cajaId: fila.cajaId,
    responsableId: fila.responsableId,
    fondoInicialEnCentavos: aCentavos(fila.fondoInicial),
    numero: fila.numero,
    anioDeNumero: fila.anioDeNumero,
    fechaDeOperacion: fila.fechaDeOperacion,
    estado: fila.estado,
  });

/** La tabla tiene seguridad por empresa y por alcance de la caja (RLS): solo ve y escribe los turnos de sus cajas. */
export class RepositorioDeTurnosDrizzle implements RepositorioDeTurnos {
  async hayAbierto(cajaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: turnos.id })
      .from(turnos)
      .where(and(eq(turnos.cajaId, cajaId), eq(turnos.estado, 'abierto')));
    return fila !== undefined;
  }

  async agregar(turno: Turno): Promise<void> {
    const { id, empresaId, fondoInicialEnCentavos, ...datos } = turno.instantanea();
    await transaccionEnCurso()
      .insert(turnos)
      .values({ ...datos, id: id.valor, empresaId: empresaId.valor, fondoInicial: deCentavos(fondoInicialEnCentavos) });
  }

  async bloquear(turnoId: string, modo: ModoDeBloqueo): Promise<Turno | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(turnos)
      .where(eq(turnos.id, turnoId))
      .for(BLOQUEO_POR_MODO[modo]);
    return fila ? aEntidad(fila) : null;
  }

  async abiertoDeLaCaja(cajaId: string): Promise<Turno | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(turnos)
      .where(and(eq(turnos.cajaId, cajaId), eq(turnos.estado, 'abierto')))
      .for('share');
    return fila ? aEntidad(fila) : null;
  }

  async ultimoDeLaCaja(cajaId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: turnos.id })
      .from(turnos)
      .where(eq(turnos.cajaId, cajaId))
      .orderBy(desc(turnos.abiertoEn), desc(turnos.numero))
      .limit(1);
    return fila?.id ?? null;
  }

  async guardarCierre(turno: Turno, foto: FotoDeCierre): Promise<void> {
    await transaccionEnCurso()
      .update(turnos)
      .set({ estado: 'cerrado', cerradoEn: sql`now()`, fotoDeCierre: foto })
      .where(eq(turnos.id, turno.id.valor));
  }

  async guardarReapertura(turno: Turno): Promise<void> {
    await transaccionEnCurso()
      .update(turnos)
      .set({ estado: 'abierto', cerradoEn: null, fotoDeCierre: null })
      .where(eq(turnos.id, turno.id.valor));
  }
}
