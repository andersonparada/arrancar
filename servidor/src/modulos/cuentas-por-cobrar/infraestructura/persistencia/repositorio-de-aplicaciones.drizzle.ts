import { and, eq } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AplicacionDeAbono,
  NuevaAplicacionDeAbono,
  RepositorioDeAplicaciones,
} from '../../aplicacion/puertos/puertos-de-aplicaciones.js';
import { aplicacionesDeAbonos } from './aplicaciones.tablas.js';

type Fila = typeof aplicacionesDeAbonos.$inferSelect;

/** Convierte la fila al dominio (el dinero en centavos enteros). */
export function aplicacionDeAbonoDeFila(fila: Fila): AplicacionDeAbono {
  return {
    id: fila.id,
    abonoId: fila.abonoId,
    cargoId: fila.cargoId,
    clienteId: fila.clienteId,
    montoCentavos: aCentavos(fila.monto),
    fecha: fila.fecha,
    vigente: fila.vigente,
  };
}

/** La tabla tiene seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class RepositorioDeAplicacionesDrizzle implements RepositorioDeAplicaciones {
  async agregar(nuevas: readonly NuevaAplicacionDeAbono[]): Promise<void> {
    if (nuevas.length === 0) return;
    const { empresaId } = contextoEnCurso();
    await transaccionEnCurso()
      .insert(aplicacionesDeAbonos)
      .values(nuevas.map(({ montoCentavos, ...resto }) => ({ ...resto, empresaId, monto: deCentavos(montoCentavos) })));
  }

  async cargosConAplicacionVigente(abonoId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ cargoId: aplicacionesDeAbonos.cargoId })
      .from(aplicacionesDeAbonos)
      .where(and(eq(aplicacionesDeAbonos.abonoId, abonoId), eq(aplicacionesDeAbonos.vigente, true)));
    return filas.map(({ cargoId }) => cargoId);
  }

  async buscar(id: string, bloquear: boolean): Promise<AplicacionDeAbono | null> {
    const consulta = transaccionEnCurso().select().from(aplicacionesDeAbonos).where(eq(aplicacionesDeAbonos.id, id));
    const [fila] = await (bloquear ? consulta.for('update') : consulta);
    return fila ? aplicacionDeAbonoDeFila(fila) : null;
  }

  async desactivar(id: string): Promise<void> {
    await transaccionEnCurso()
      .update(aplicacionesDeAbonos)
      .set({ vigente: false, actualizadoEn: new Date() })
      .where(eq(aplicacionesDeAbonos.id, id));
  }
}
