import { eq } from 'drizzle-orm';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioJornadas } from '../../aplicacion/puertos/repositorio-jornadas.js';
import { Jornada, type JornadaId } from '../../dominio/jornada.js';
import { jornadas } from './jornadas.tablas.js';

type Fila = typeof jornadas.$inferSelect;

const aEntidad = ({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): Jornada =>
  Jornada.reconstruir({ ...campos, id: Identificador.desde(id), empresaId: Identificador.desde(empresaId) });

const aFila = (jornada: Jornada): typeof jornadas.$inferInsert => {
  const { id, empresaId, ...datos } = jornada.instantanea();
  return { ...datos, id: id.valor, empresaId: empresaId.valor };
};

/** La tabla tiene seguridad por empresa y por finca (RLS): ninguna consulta necesita filtrar por ellas. */
export class RepositorioJornadasDrizzle implements RepositorioJornadas {
  async buscar(id: JornadaId): Promise<Jornada | null> {
    const [fila] = await transaccionEnCurso().select().from(jornadas).where(eq(jornadas.id, id.valor));
    return fila ? aEntidad(fila) : null;
  }

  async agregar(jornada: Jornada): Promise<void> {
    await transaccionEnCurso().insert(jornadas).values(aFila(jornada));
  }

  async guardar(jornada: Jornada): Promise<void> {
    await transaccionEnCurso().update(jornadas).set(aFila(jornada)).where(eq(jornadas.id, jornada.id.valor));
  }

  async eliminar(jornada: Jornada): Promise<void> {
    await transaccionEnCurso().delete(jornadas).where(eq(jornadas.id, jornada.id.valor));
  }
}
