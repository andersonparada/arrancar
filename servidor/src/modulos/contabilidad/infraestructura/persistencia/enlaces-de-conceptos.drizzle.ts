import { eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { EnlaceDeConcepto, EnlacesDeConceptos } from '../../aplicacion/puertos/enlaces-de-conceptos.js';
import { cuentas } from './cuentas.tablas.js';
import { enlaces } from './enlaces.tablas.js';

export class EnlacesDeConceptosDrizzle implements EnlacesDeConceptos {
  listar(): Promise<EnlaceDeConcepto[]> {
    return transaccionEnCurso()
      .select({ llave: enlaces.llave, pideTercero: cuentas.pideTercero })
      .from(enlaces)
      .innerJoin(cuentas, eq(cuentas.id, enlaces.cuentaId))
      .where(eq(enlaces.rol, 'concepto_bancario'));
  }
}
