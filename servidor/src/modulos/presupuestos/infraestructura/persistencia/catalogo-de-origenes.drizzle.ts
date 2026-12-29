import { and, asc, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { cuentas } from '../../../contabilidad/infraestructura/persistencia/cuentas.tablas.js';
import { conceptosDeGasto } from '../../../libro-de-compras/infraestructura/persistencia/conceptos-de-gasto.tablas.js';
import type { CatalogoDeOrigenes, CuentaDelCatalogo } from '../../aplicacion/puertos/catalogo-de-origenes.js';
import type { ConceptoDeOrigenDto, CuentaDeOrigenDto } from '../../aplicacion/dto/origenes.dto.js';

const deCuenta = { id: cuentas.id, codigo: cuentas.codigo, nombre: cuentas.nombre };
const deConcepto = { id: conceptosDeGasto.id, nombre: conceptosDeGasto.nombre };

export class CatalogoDeOrigenesDrizzle implements CatalogoDeOrigenes {
  cuentasElegibles(): Promise<CuentaDeOrigenDto[]> {
    const elegibles = and(eq(cuentas.tipo, 'resultados'), eq(cuentas.esDeDetalle, true), eq(cuentas.activo, true));
    return transaccionEnCurso().select(deCuenta).from(cuentas).where(elegibles).orderBy(asc(cuentas.codigo));
  }

  conceptosElegibles(): Promise<ConceptoDeOrigenDto[]> {
    return transaccionEnCurso()
      .select(deConcepto)
      .from(conceptosDeGasto)
      .where(eq(conceptosDeGasto.activo, true))
      .orderBy(asc(conceptosDeGasto.nombre));
  }

  cuentasPorId(ids: readonly string[]): Promise<CuentaDelCatalogo[]> {
    return transaccionEnCurso()
      .select({ ...deCuenta, tipo: cuentas.tipo, esDeDetalle: cuentas.esDeDetalle, activo: cuentas.activo })
      .from(cuentas)
      .where(inArray(cuentas.id, [...ids]))
      .orderBy(asc(cuentas.codigo));
  }

  conceptosPorId(ids: readonly string[]): Promise<ConceptoDeOrigenDto[]> {
    return transaccionEnCurso()
      .select(deConcepto)
      .from(conceptosDeGasto)
      .where(inArray(conceptosDeGasto.id, [...ids]))
      .orderBy(asc(conceptosDeGasto.nombre));
  }
}
