import { and, asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LectorDeOrigen } from '../../aplicacion/puertos/lector-de-origen.js';
import type { Activo } from '../../dominio/activo.js';
import type { Clase } from '../../dominio/clase.js';
import type { IncisoFiscal } from '../../dominio/incisos-fiscales.js';
import { mapeadorDeActivo } from './activo.mapeador.js';
import { activos } from './activos.tablas.js';
import { mapeadorDeClase } from './clase.mapeador.js';
import { clases } from './clases.tablas.js';

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class LectorDeOrigenDrizzle implements LectorDeOrigen {
  async activoDeOrigenBloqueando({ modulo, origenId }: { modulo: string; origenId: string }): Promise<Activo | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(activos)
      .where(and(eq(activos.moduloDeOrigen, modulo), eq(activos.origenId, origenId)))
      .for('update');
    return fila ? mapeadorDeActivo.aEntidad(fila) : null;
  }

  async claseActivaDelInciso(inciso: IncisoFiscal): Promise<Clase | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(clases)
      .where(and(eq(clases.incisoFiscal, inciso), eq(clases.activo, true)))
      .orderBy(asc(clases.nombre))
      .limit(1);
    return fila ? mapeadorDeClase.aEntidad(fila) : null;
  }
}
