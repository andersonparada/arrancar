import { and, asc, eq, isNull, lte, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeSaldosEnLibros } from '../../aplicacion/puertos/consultas-de-saldos-en-libros.js';
import type { SaldoConMoneda } from '../../aplicacion/saldos-en-quetzales.js';
import { efectoEnLibros } from './condiciones-en-transito.js';
import { cuentasBancarias } from './cuentas-bancarias.tablas.js';
import { movimientos } from './movimientos.tablas.js';

/** El mismo efecto, con lo que valió en quetzales cada movimiento. */
const efectoEnQuetzales = sql`case when ${movimientos.tipo} = 'credito' then ${movimientos.montoEnQuetzales} else -${movimientos.montoEnQuetzales} end`;
type FilaDeSaldo = Pick<SaldoConMoneda, 'cuentaBancariaId' | 'nombre' | 'moneda'> & {
  libros: string;
  enQuetzales: string;
};
const sumaDe = (efecto: unknown) => sql<string>`(coalesce(sum(${efecto}), 0))::numeric(14,2)::text`;

const aSaldo = ({ libros, enQuetzales, ...cuenta }: FilaDeSaldo): SaldoConMoneda => ({
  ...cuenta,
  saldoCentavos: aCentavos(libros),
  saldoEnQuetzalesCentavos: aCentavos(enQuetzales),
});

/** La misma suma de «Saldos por cuenta» (efecto en libros de lo vigente hasta la fecha), una fila por cuenta. */
export class ConsultasDeSaldosEnLibrosDrizzle implements ConsultasDeSaldosEnLibros {
  async hasta(fecha: string): Promise<SaldoConMoneda[]> {
    const filas = await transaccionEnCurso()
      .select({
        cuentaBancariaId: cuentasBancarias.id,
        nombre: cuentasBancarias.nombre,
        moneda: cuentasBancarias.moneda,
        libros: sumaDe(efectoEnLibros),
        enQuetzales: sumaDe(efectoEnQuetzales),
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
      .groupBy(cuentasBancarias.id, cuentasBancarias.nombre, cuentasBancarias.moneda)
      .orderBy(asc(cuentasBancarias.nombre), asc(cuentasBancarias.id));
    return filas.map(aSaldo);
  }
}
