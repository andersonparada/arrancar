import { and, asc, eq, isNull, or, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RolDeCuenta } from '../../../core/contratos/contabilidad.contratos.js';
import type { ResolutorDeEnlaces } from '../../aplicacion/puertos/puertos-de-hechos.js';
import { enlaces } from './enlaces.tablas.js';

/** La tabla tiene seguridad por empresa (RLS): solo se ven los enlaces de la empresa activa. */
export class ResolutorDeEnlacesDrizzle implements ResolutorDeEnlaces {
  async cuentaDe(rol: RolDeCuenta, llave: string | null): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ cuentaId: enlaces.cuentaId })
      .from(enlaces)
      .where(
        and(
          eq(enlaces.rol, rol),
          llave === null ? isNull(enlaces.llave) : or(eq(enlaces.llave, llave), isNull(enlaces.llave)),
        ),
      )
      .orderBy(asc(sql`${enlaces.llave} is null`))
      .limit(1);
    return fila?.cuentaId ?? null;
  }
}
