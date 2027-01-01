import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CorteDeComprasPagadas,
  SaldoDeProveedorDelLibro,
  SaldosDeComprasPagadas,
} from '../../aplicacion/puertos/puertos-de-pagos.js';
import { comprasConSaldo } from './compras-con-saldo.sql.js';

type Fila = Omit<SaldoDeProveedorDelLibro, 'netoCentavos'> & { neto: string };

export class SaldosDeComprasPagadasDrizzle implements SaldosDeComprasPagadas {
  async alCorte(corte: CorteDeComprasPagadas): Promise<{ hayCompras: boolean; saldos: SaldoDeProveedorDelLibro[] }> {
    const transaccion = transaccionEnCurso();
    const { rows: alguna } = await transaccion.execute(
      sql`select 1 from libro_de_compras.documentos where destino = 'libro-de-compras' limit 1`,
    );
    if (alguna.length === 0) return { hayCompras: false, saldos: [] };
    const { rows } = await transaccion.execute(sql`
      with ${comprasConSaldo(corte)}
      select p.tercero_id as "terceroId", p.categoria_id as "categoriaId", max(c.nombre_emisor) as nombre,
             sum(c.saldo)::numeric(14,2)::text as neto
        from compras c join terceros.proveedores p on p.id = c.proveedor_id
       group by p.tercero_id, p.categoria_id
      having sum(c.saldo) <> 0
       order by 3`);
    const saldos = (rows as unknown as Fila[]).map(({ neto, ...fila }) => ({ ...fila, netoCentavos: aCentavos(neto) }));
    return { hayCompras: true, saldos };
  }
}
