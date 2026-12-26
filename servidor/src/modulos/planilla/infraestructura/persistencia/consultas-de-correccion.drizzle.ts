/** Lo que «Corregir el pago» y la ficha preguntan de un pago; la seguridad de la base limita lo que se ve. */
import { and, eq, inArray, ne } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LigaDePago, LigasDelPago } from '../../aplicacion/puertos/puertos-de-pagos.js';
import { lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import { pagos } from './pagos.tablas.js';

export async function anotadoEn(pagoId: string): Promise<Date> {
  const [fila] = await transaccionEnCurso()
    .select({ creadoEn: pagos.creadoEn })
    .from(pagos)
    .where(eq(pagos.id, pagoId));
  return fila!.creadoEn;
}

async function ligaDonde(condicion: ReturnType<typeof eq>): Promise<LigaDePago | null> {
  const [fila] = await transaccionEnCurso()
    .select({ id: pagos.id, numero: pagos.numero, anio: pagos.anio })
    .from(pagos)
    .where(condicion);
  return fila ?? null;
}

export async function ligasDelPago(pago: { id: string; reemplazaAId: string | null }): Promise<LigasDelPago> {
  return {
    anterior: pago.reemplazaAId ? await ligaDonde(eq(pagos.id, pago.reemplazaAId)) : null,
    posterior: await ligaDonde(eq(pagos.reemplazaAId, pago.id)),
  };
}

export async function hayIsrEn(reciboIds: readonly string[]): Promise<boolean> {
  const filas = await transaccionEnCurso()
    .select({ id: lineasDeRecibo.id })
    .from(lineasDeRecibo)
    .where(
      and(
        inArray(lineasDeRecibo.reciboId, [...reciboIds]),
        eq(lineasDeRecibo.naturaleza, 'isr'),
        ne(lineasDeRecibo.monto, '0.00'),
      ),
    )
    .limit(1);
  return filas.length > 0;
}
