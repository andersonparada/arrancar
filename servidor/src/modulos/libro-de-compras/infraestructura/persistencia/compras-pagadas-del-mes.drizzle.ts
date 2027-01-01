import { sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PagadoAlProveedorEnElMes } from '../../../core/contratos/libro-de-compras.contratos.js';
import type { ComprasPagadasDelMes } from '../../aplicacion/puertos/puertos-de-pagos.js';
import { comprasConSaldo } from './compras-con-saldo.sql.js';

interface Fila {
  serie: string | null;
  numero: string;
  efectivo: boolean;
  monto: string;
}

export class ComprasPagadasDelMesDrizzle implements ComprasPagadasDelMes {
  async delProveedor(proveedorId: string, mes: string): Promise<PagadoAlProveedorEnElMes> {
    const { rows } = await transaccionEnCurso().execute(sql`
      with ${comprasConSaldo()}
      select c.serie, c.numero, (c.total - c.notas)::text as monto,
             bool_or(p.forma = 'efectivo' or (p.forma = 'propietario' and p.medio_del_tercero = 'efectivo')) as efectivo
        from compras c
        join libro_de_compras.pagos_de_documentos p
          on p.documento_id = c.id and p.estado = 'vigente' and p.sentido = 'pago'
       where c.proveedor_id = ${proveedorId} and c.estado <> 'anulado'
         and p.fecha >= ${mes}::date and p.fecha < ${mes}::date + interval '1 month'
       group by c.id, c.serie, c.numero, c.total, c.notas`);
    return sumar(rows as unknown as Fila[]);
  }
}

function sumar(filas: Fila[]): PagadoAlProveedorEnElMes {
  const total = (enEfectivo: boolean) =>
    filas.filter((f) => f.efectivo === enEfectivo).reduce((suma, f) => suma + aCentavos(f.monto), 0);
  return {
    efectivoCentavos: total(true),
    bancarizadoCentavos: total(false),
    comprobantes: filas.map(({ serie, numero }) => `Factura ${[serie, numero].filter(Boolean).join('-')} ya pagada`),
  };
}
