import { eq } from 'drizzle-orm';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FuncionesDeLaEmpresa } from '../../aplicacion/puertos/puertos-de-funciones.js';
import type { FuncionesDeEmpresa } from '../../dominio/funciones-de-empresa.js';
import { funcionesDeEmpresa } from './funciones-de-empresa.tablas.js';

/** La fila de funciones de la empresa en PostgreSQL; la seguridad por empresa la pone la transacción. */
export class FuncionesDeLaEmpresaDrizzle implements FuncionesDeLaEmpresa {
  async leer(): Promise<FuncionesDeEmpresa | null> {
    const [fila] = await transaccionEnCurso()
      .select({
        caja: funcionesDeEmpresa.caja,
        credito: funcionesDeEmpresa.credito,
        cartera: funcionesDeEmpresa.cartera,
        controlDeExistencias: funcionesDeEmpresa.controlDeExistencias,
      })
      .from(funcionesDeEmpresa)
      .where(eq(funcionesDeEmpresa.empresaId, contextoEnCurso().empresaId))
      .limit(1);
    return fila ?? null;
  }

  async guardar(funciones: FuncionesDeEmpresa): Promise<void> {
    await transaccionEnCurso()
      .update(funcionesDeEmpresa)
      .set({
        caja: funciones.caja,
        credito: funciones.credito,
        cartera: funciones.cartera,
        controlDeExistencias: funciones.controlDeExistencias,
      })
      .where(eq(funcionesDeEmpresa.empresaId, contextoEnCurso().empresaId));
  }
}
