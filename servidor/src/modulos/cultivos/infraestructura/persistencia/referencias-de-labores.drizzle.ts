import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { activos } from '../../../activos-fijos/infraestructura/persistencia/activos.tablas.js';
import type {
  JornaleroParaLabor,
  ReferenciasDeLabores,
  TipoDeLaborParaLabor,
} from '../../aplicacion/puertos/labores.js';
import { jornaleros } from './jornaleros.tablas.js';
import { rubros } from './rubros.tablas.js';
import { tiposDeLabor } from './tipos-de-labor.tablas.js';

/** Lo que una labor comprueba de otros registros, buscado por la RLS de la empresa. */
export class ReferenciasDeLaboresDrizzle implements ReferenciasDeLabores {
  async tipoDeLabor(tipoDeLaborId: string): Promise<TipoDeLaborParaLabor | null> {
    const [fila] = await transaccionEnCurso()
      .select({ rubroId: tiposDeLabor.rubroId, activo: tiposDeLabor.activo })
      .from(tiposDeLabor)
      .where(eq(tiposDeLabor.id, tipoDeLaborId));
    return fila ?? null;
  }

  async rubroActivo(rubroId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ activo: rubros.activo })
      .from(rubros)
      .where(eq(rubros.id, rubroId));
    return fila?.activo === true;
  }

  async jornalero(jornaleroId: string): Promise<JornaleroParaLabor | null> {
    const [fila] = await transaccionEnCurso()
      .select({
        nombre: jornaleros.nombre,
        dpi: jornaleros.dpi,
        afiliadoIgss: jornaleros.afiliadoIgss,
        activo: jornaleros.activo,
      })
      .from(jornaleros)
      .where(eq(jornaleros.id, jornaleroId));
    return fila ?? null;
  }

  async activoFijoExiste(activoFijoId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: activos.id })
      .from(activos)
      .where(eq(activos.id, activoFijoId))
      .limit(1);
    return fila !== undefined;
  }
}
