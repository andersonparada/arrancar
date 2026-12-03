import { and, eq } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConteoDeCambioDeControl,
  ConteoReemplazado,
  InventariosPeriodicosDeLaEmpresa,
} from '../../aplicacion/puertos/puertos-para-apagar.js';
import { inventariosPeriodicos } from './funciones-de-empresa.tablas.js';

/** Los conteos valuados de lo que se vende sin kardex, en PostgreSQL (§24.8-D). Sin `delete`: se anulan con motivo. */
export class InventariosPeriodicosDrizzle implements InventariosPeriodicosDeLaEmpresa {
  async registrarCambioDeControl(conteo: ConteoDeCambioDeControl): Promise<ConteoReemplazado | null> {
    const reemplazado = await this.anularElVigenteDelDia(conteo);
    await transaccionEnCurso()
      .insert(inventariosPeriodicos)
      .values({
        empresaId: contextoEnCurso().empresaId,
        fecha: conteo.fecha,
        tipo: 'cambio_de_control',
        valor: deCentavos(conteo.valorCentavos),
        contadoPor: conteo.contadoPor,
        autorizadoPor: conteo.autorizadoPor,
        motivo: conteo.motivo,
      });
    return reemplazado;
  }

  /** Un segundo conteo del día anula el anterior (el índice único solo admite uno vigente por fecha y tipo). */
  private async anularElVigenteDelDia(conteo: ConteoDeCambioDeControl): Promise<ConteoReemplazado | null> {
    const [fila] = await transaccionEnCurso()
      .update(inventariosPeriodicos)
      .set({
        estado: 'anulada',
        anuladoEn: new Date(),
        anuladoPor: conteo.contadoPor,
        motivoDeAnulacion: 'Reemplazado por un conteo posterior del mismo día',
      })
      .where(
        and(
          eq(inventariosPeriodicos.fecha, conteo.fecha),
          eq(inventariosPeriodicos.tipo, 'cambio_de_control'),
          eq(inventariosPeriodicos.estado, 'vigente'),
        ),
      )
      .returning();
    return fila ? aReemplazado(fila) : null;
  }
}

function aReemplazado(fila: typeof inventariosPeriodicos.$inferSelect): ConteoReemplazado {
  return {
    id: fila.id,
    fecha: fila.fecha,
    valorCentavos: aCentavos(fila.valor),
    contadoPor: fila.contadoPor,
    autorizadoPor: fila.autorizadoPor,
    motivo: fila.motivo,
  };
}
