import { and, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeTurnos } from '../../aplicacion/puertos/puertos-de-turnos.js';
import type { Turno } from '../../dominio/turno.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { turnos } from './turnos.tablas.js';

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
}
