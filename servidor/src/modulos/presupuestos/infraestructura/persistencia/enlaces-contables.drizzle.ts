import { inArray } from 'drizzle-orm';
import { enlaces } from '../../../contabilidad/infraestructura/persistencia/enlaces.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LecturaDeEnlacesContables } from '../../aplicacion/puertos/lecturas-del-dinero.js';
import { grupoDeCuenta } from '../../dominio/contra-real/reparto.js';
import type { EnlacesContables } from '../../dominio/dinero/entrada.js';
import { RealContableDrizzle } from './real-contable.drizzle.js';

/** Las cuentas que Contabilidad enlaza a los conceptos de Bancos y del libro, y cuáles son de ingresos. */
export class EnlacesContablesDrizzle implements LecturaDeEnlacesContables {
  async enlaces(): Promise<EnlacesContables> {
    const filas = await transaccionEnCurso()
      .select()
      .from(enlaces)
      .where(inArray(enlaces.rol, ['concepto_bancario', 'gasto_por_concepto']));
    const bancarios = filas.filter((fila) => fila.rol === 'concepto_bancario' && fila.llave);
    const deGasto = filas.filter((fila) => fila.rol === 'gasto_por_concepto');
    const cuentas = await new RealContableDrizzle().cuentas();
    return {
      cuentaDeConceptoBancario: new Map(bancarios.map((fila) => [fila.llave!, fila.cuentaId])),
      cuentaDeConceptoDeGasto: new Map(deGasto.map((fila) => [fila.llave, fila.cuentaId])),
      cuentasDeIngreso: new Set(cuentas.filter((c) => grupoDeCuenta(c) === 'ingreso').map(({ id }) => id)),
    };
  }
}
