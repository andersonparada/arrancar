import { and, asc, eq, or, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PagoGuardado, PagoNuevo, RepositorioDePagos } from '../../aplicacion/puertos/puertos-de-pagos.js';
import type { DocumentoPagable } from '../../dominio/calculo-de-pago.js';
import { filaPagable, type FilaPagable } from './documento-pagable.mapeador.js';
import { comprasConSaldo } from './compras-con-saldo.sql.js';
import { pagosDeDocumentos as pagos } from './pagos-de-documentos.tablas.js';

type Fila = typeof pagos.$inferSelect;

function aPago({ monto, retencionNoPracticada, estado, empresaId: _empresaId, ...fila }: Fila): PagoGuardado {
  return {
    ...fila,
    monto: aCentavos(monto),
    retencionNoPracticada: aCentavos(retencionNoPracticada),
    vigente: estado === 'vigente',
  };
}

/** RLS limita las tablas a la empresa de la transacción. */
export class RepositorioDePagosDrizzle implements RepositorioDePagos {
  async bloquearDocumento(documentoId: string): Promise<DocumentoPagable | null> {
    const transaccion = transaccionEnCurso();
    await transaccion.execute(sql`select 1 from libro_de_compras.documentos where id = ${documentoId} for update`);
    const { rows } = await transaccion.execute(sql`
      with ${comprasConSaldo()}
      select c.*, d.moneda, d.periodo::text as periodo,
             (select coalesce(sum(monto), 0) from libro_de_compras.retenciones r
               where r.documento_id = c.id and r.impuesto = 'iva')::text as retencion_iva,
             (select coalesce(sum(monto), 0) from libro_de_compras.retenciones r
               where r.documento_id = c.id and r.impuesto = 'isr')::text as retencion_isr
        from compras c join libro_de_compras.documentos d on d.id = c.id
       where c.id = ${documentoId}`);
    return rows[0] ? filaPagable(rows[0] as unknown as FilaPagable) : null;
  }

  async vigentes(documentoId: string): Promise<PagoGuardado[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(pagos)
      .where(and(eq(pagos.documentoId, documentoId), eq(pagos.estado, 'vigente')))
      .orderBy(asc(pagos.creadoEn));
    return filas.map(aPago);
  }

  async buscar(pagoId: string): Promise<PagoGuardado | null> {
    const [fila] = await transaccionEnCurso().select().from(pagos).where(eq(pagos.id, pagoId));
    return fila ? aPago(fila) : null;
  }

  async agregar({ monto, retencionNoPracticada, ...pago }: PagoNuevo): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .insert(pagos)
      .values({
        ...pago,
        // La hora del reloj y no la del inicio de la transacción: ya con la factura bloqueada, dice qué fue primero.
        creadoEn: sql`clock_timestamp()`,
        empresaId: sql`nullif(current_setting('app.empresa_id', true), '')::uuid`,
        monto: deCentavos(monto),
        retencionNoPracticada: deCentavos(retencionNoPracticada),
      })
      .returning({ id: pagos.id });
    return fila!.id;
  }

  async anular(pagoId: string, { anuladoPor, motivo }: { anuladoPor: string; motivo: string }): Promise<void> {
    await transaccionEnCurso()
      .update(pagos)
      .set({ estado: 'anulado', anuladoEn: new Date(), anuladoPor, motivoDeAnulacion: motivo })
      .where(eq(pagos.id, pagoId));
  }

  async tuvoPagos(documentoId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: pagos.id })
      .from(pagos)
      .where(or(eq(pagos.documentoId, documentoId), eq(pagos.notaId, documentoId)))
      .limit(1);
    return filas.length > 0;
  }

  async bloquearFacturaDeLaNota(notaId: string): Promise<void> {
    await transaccionEnCurso().execute(sql`
      select 1 from libro_de_compras.documentos where id = (select documento_afectado_id
        from libro_de_compras.documentos where id = ${notaId} and tipo = 'nota_de_credito') for update`);
  }

  async dependeUnPagoDeLaNota(notaId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute(sql`
      select 1
        from libro_de_compras.pagos_de_documentos p
        join libro_de_compras.documentos n on n.id = ${notaId} and n.tipo = 'nota_de_credito'
       where p.estado = 'vigente'
         and (p.nota_id = n.id or (p.documento_id = n.documento_afectado_id and p.creado_en > n.creado_en))
       limit 1`);
    return rows.length > 0;
  }
}
