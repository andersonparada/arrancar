import { and, eq, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ImpuestoAnotado,
  LlaveDeImpuesto,
  RepositorioDeDinero,
  SeguimientoNuevo,
  SeguimientoRegistrado,
} from '../../aplicacion/puertos/repositorio-de-dinero.js';
import { ajustesDeImpuestos } from './ajustes-de-impuestos.tablas.js';
import { seguimientos } from './seguimientos.tablas.js';

/** Las tablas tienen seguridad por empresa (RLS): solo se ve y se escribe lo de la empresa activa. */
export class RepositorioDeDineroDrizzle implements RepositorioDeDinero {
  async tomarTurno(empresaId: string): Promise<void> {
    await transaccionEnCurso().execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${`presupuestos.dinero:${empresaId}`}, 0))`,
    );
  }

  async yaAnotado(claveDeIdempotencia: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: seguimientos.id })
      .from(seguimientos)
      .where(eq(seguimientos.claveDeIdempotencia, claveDeIdempotencia));
    return fila !== undefined;
  }

  async agregarSeguimiento({ centavos, ...nuevo }: SeguimientoNuevo): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .insert(seguimientos)
      .values({ ...nuevo, monto: deCentavos(centavos), empresaId: sql`current_setting('app.empresa_id')::uuid` })
      .returning({ id: seguimientos.id });
    return fila!.id;
  }

  async seguimientoVigente(id: string): Promise<SeguimientoRegistrado | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(seguimientos)
      .where(and(eq(seguimientos.id, id), eq(seguimientos.vigente, true)));
    if (!fila) return null;
    const { renglonId, accion, monto, mesOrigen, mesNuevo } = fila;
    return { id, renglonId, accion, centavos: aCentavos(monto), mesOrigen, mesNuevo };
  }

  async deshacerSeguimiento(id: string): Promise<void> {
    await transaccionEnCurso().update(seguimientos).set({ vigente: false }).where(eq(seguimientos.id, id));
  }

  async impuestoAnotado({ mes, clase }: LlaveDeImpuesto): Promise<ImpuestoAnotado | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(ajustesDeImpuestos)
      .where(and(eq(ajustesDeImpuestos.mes, mes), eq(ajustesDeImpuestos.clase, clase)));
    return fila ? { id: fila.id, mes, clase, centavos: aCentavos(fila.monto), motivo: fila.motivo } : null;
  }

  async anotarImpuesto(llave: LlaveDeImpuesto, datos: { centavos: number; motivo: string | null }): Promise<string> {
    const valores = { monto: deCentavos(datos.centavos), motivo: datos.motivo };
    const [fila] = await transaccionEnCurso()
      .insert(ajustesDeImpuestos)
      .values({ ...llave, ...valores, empresaId: sql`current_setting('app.empresa_id')::uuid` })
      .onConflictDoUpdate({
        target: [ajustesDeImpuestos.empresaId, ajustesDeImpuestos.mes, ajustesDeImpuestos.clase],
        set: valores,
      })
      .returning({ id: ajustesDeImpuestos.id });
    return fila!.id;
  }

  async quitarImpuesto(id: string): Promise<void> {
    await transaccionEnCurso().delete(ajustesDeImpuestos).where(eq(ajustesDeImpuestos.id, id));
  }
}
