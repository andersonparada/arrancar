import { eq, sql } from 'drizzle-orm';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AnulacionDeCompensacion,
  CompensacionNueva,
  RepositorioDeCompensaciones,
} from '../../aplicacion/puertos/puertos-de-compensaciones.js';
import type { RenglonDeCompensacion } from '../../dominio/compensaciones/compensacion.js';
import { compensaciones, compensacionesRenglones } from './compensaciones.tablas.js';

const filaDelRenglon = ({
  montoCentavos,
  saldoAnteriorCentavos,
  retencionCentavos,
  ...renglon
}: RenglonDeCompensacion) => ({
  ...renglon,
  monto: deCentavos(montoCentavos),
  saldoAnterior: deCentavos(saldoAnteriorCentavos),
  retencion: deCentavos(retencionCentavos),
});

/** Las compensaciones y la constancia de sus renglones (RLS por empresa). */
export class RepositorioDeCompensacionesDrizzle implements RepositorioDeCompensaciones {
  async reservarClave(clave: string) {
    const tx = transaccionEnCurso();
    const llave = `cuentas-por-cobrar.compensacion:${contextoEnCurso().empresaId}:${clave}`;
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${llave}, 0))`);
    const [fila] = await tx
      .select({ id: compensaciones.id, hashDelContenido: compensaciones.hashDelContenido })
      .from(compensaciones)
      .where(eq(compensaciones.claveDeIdempotencia, clave));
    return fila ?? null;
  }

  async agregar(nueva: CompensacionNueva, renglones: readonly RenglonDeCompensacion[]) {
    const { montoCentavos, sumaDelMesCentavos, ...datos } = nueva;
    const sumaDelMes = sumaDelMesCentavos === null ? null : deCentavos(sumaDelMesCentavos);
    const { empresaId } = contextoEnCurso();
    const tx = transaccionEnCurso();
    const monto = deCentavos(montoCentavos);
    await tx.insert(compensaciones).values({ ...datos, monto, sumaDelMes, empresaId });
    await tx
      .insert(compensacionesRenglones)
      .values(renglones.map((renglon) => ({ ...filaDelRenglon(renglon), compensacionId: datos.id, empresaId })));
  }

  async bloquear(id: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: compensaciones.id })
      .from(compensaciones)
      .where(eq(compensaciones.id, id))
      .for('update');
    return filas.length > 0;
  }

  async ponerArchivo(id: string, archivoId: string) {
    await transaccionEnCurso()
      .update(compensaciones)
      .set({ archivoId, actualizadoEn: new Date() })
      .where(eq(compensaciones.id, id));
  }

  async anular(id: string, { fecha, anuladoPor, motivo, referenciaDeAnulacion }: AnulacionDeCompensacion) {
    await transaccionEnCurso()
      .update(compensaciones)
      .set({
        estado: 'anulado',
        fechaDeAnulacion: fecha,
        anuladoEn: new Date(),
        anuladoPor,
        motivoDeAnulacion: motivo,
        referenciaDeAnulacion,
        anuladaPorErrorDeRegistro: referenciaDeAnulacion === null,
        actualizadoEn: new Date(),
      })
      .where(eq(compensaciones.id, id));
  }
}
