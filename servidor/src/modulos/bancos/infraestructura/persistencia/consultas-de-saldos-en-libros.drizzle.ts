import { and, asc, eq, isNull, lte, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasDeSaldosEnLibros,
  SaldoEnLibrosDeCuenta,
} from '../../aplicacion/puertos/consultas-de-saldos-en-libros.js';
import { efectoEnLibros } from './condiciones-en-transito.js';
import { cuentasBancarias } from './cuentas-bancarias.tablas.js';
import { movimientos } from './movimientos.tablas.js';

/** La misma suma de «Saldos por cuenta» (efecto en libros de lo vigente hasta la fecha), una fila por cuenta. */
export class ConsultasDeSaldosEnLibrosDrizzle implements ConsultasDeSaldosEnLibros {
  async hasta(fecha: string): Promise<SaldoEnLibrosDeCuenta[]> {
    const filas = await transaccionEnCurso()
      .select({
        cuentaBancariaId: cuentasBancarias.id,
        nombre: cuentasBancarias.nombre,
        libros: sql<string>`(coalesce(sum(${efectoEnLibros}), 0))::numeric(14,2)::text`,
      })
      .from(cuentasBancarias)
      .leftJoin(
        movimientos,
        and(
          eq(movimientos.cuentaBancariaId, cuentasBancarias.id),
          isNull(movimientos.anuladoEn),
          lte(movimientos.fecha, fecha),
        ),
      )
      .groupBy(cuentasBancarias.id, cuentasBancarias.nombre)
      .orderBy(asc(cuentasBancarias.nombre), asc(cuentasBancarias.id));
    return filas.map(({ libros, ...cuenta }) => ({ ...cuenta, saldoCentavos: aCentavos(libros) }));
  }
}
