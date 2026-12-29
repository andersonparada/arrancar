import { and, eq, ne, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { documentos as documentosDelLibro } from '../../../libro-de-compras/infraestructura/persistencia/documentos.tablas.js';
import { lineasDeDocumento } from '../../../libro-de-compras/infraestructura/persistencia/lineas-de-documento.tablas.js';
import type { BajaGuardada, BajasPorFacturar } from '../../aplicacion/puertos/ligas-por-facturar.js';
import { aCentavosEnteros, aDiezmilesimas, deCentavosEnteros, deDiezmilesimas } from '../../dominio/decimales.js';
import { delMismoUsuario, tomarCandadoDeLaClave } from './candado-de-la-clave.js';
import { cierresDeEntradasPorFacturar as bajas } from './bajas.tablas.js';
import { movimientos } from './movimientos.tablas.js';
import { aplicadoSql, costoDeLineaSql, descartadaSql, restoDeLineaSql } from './sql-de-lineas-de-compra.js';

export class BajasPorFacturarDrizzle implements BajasPorFacturar {
  async agregar({ cantidad, monto, ...baja }: BajaGuardada): Promise<void> {
    await transaccionEnCurso()
      .insert(bajas)
      .values({
        ...baja,
        empresaId: deLaTransaccion.empresa(),
        cantidad: deDiezmilesimas(cantidad),
        monto: deCentavosEnteros(monto),
      });
  }

  async reservarClave(clave: string): Promise<string | null> {
    await tomarCandadoDeLaClave(clave);
    const [fila] = await transaccionEnCurso()
      .select({ huella: bajas.hashDelContenido })
      .from(bajas)
      .where(and(eq(bajas.claveDeIdempotencia, clave), delMismoUsuario()))
      .limit(1);
    return fila?.huella ?? null;
  }

  async buscar(bajaId: string): Promise<BajaGuardada | null> {
    const [fila] = await transaccionEnCurso().select().from(bajas).where(eq(bajas.id, bajaId)).for('update');
    if (!fila) return null;
    return {
      ...{ id: fila.id, movimientoId: fila.movimientoId, claseDeBaja: fila.claseDeBaja, motivo: fila.motivo },
      ...{ soporte: fila.soporte, fecha: fila.fecha, vigente: fila.vigente },
      documentoDeAjusteId: fila.documentoDeAjusteId,
      cantidad: aDiezmilesimas(fila.cantidad),
      monto: aCentavosEnteros(fila.monto),
    };
  }

  async deshacer(bajaId: string, { motivo, usuarioId, ahora }: Parameters<BajasPorFacturar['deshacer']>[1]) {
    await transaccionEnCurso()
      .update(bajas)
      .set({ vigente: false, deshechoEn: ahora, deshechoPor: usuarioId, motivoDeDeshacer: motivo })
      .where(eq(bajas.id, bajaId));
  }

  async tieneBajas(entradaId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: bajas.id })
      .from(bajas)
      .innerJoin(movimientos, eq(movimientos.id, bajas.movimientoId))
      .where(and(eq(movimientos.documentoId, entradaId), eq(bajas.vigente, true)))
      .limit(1);
    return filas.length > 0;
  }

  async hayFacturaPendiente(proveedorId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: lineasDeDocumento.id })
      .from(lineasDeDocumento)
      .innerJoin(documentosDelLibro, eq(documentosDelLibro.id, lineasDeDocumento.documentoId))
      .where(
        and(
          eq(documentosDelLibro.proveedorId, proveedorId),
          eq(documentosDelLibro.estado, 'vigente'),
          ne(documentosDelLibro.tipo, 'nota_de_credito'),
          eq(lineasDeDocumento.esInventario, true),
          eq(lineasDeDocumento.enPuenteDeInventario, true),
          sql`${costoDeLineaSql} > ${aplicadoSql} + ${restoDeLineaSql}`,
          sql`not ${descartadaSql}`,
        ),
      )
      .limit(1);
    return filas.length > 0;
  }
}
