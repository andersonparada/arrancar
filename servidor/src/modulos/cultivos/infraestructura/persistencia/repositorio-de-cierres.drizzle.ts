import { and, eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CierreNuevo, CierreVigente, RepositorioDeCierres } from '../../aplicacion/puertos/cierres.js';
import { cierresDeCiclo } from './cierres-de-ciclo.tablas.js';

export class RepositorioDeCierresDrizzle implements RepositorioDeCierres {
  async agregar(cierre: CierreNuevo): Promise<void> {
    const { totales } = cierre;
    await transaccionEnCurso()
      .insert(cierresDeCiclo)
      .values({
        ...{ id: cierre.id, empresaId: cierre.empresaId, cicloId: cierre.cicloId, localidadId: cierre.localidadId },
        fecha: cierre.fecha,
        costoReal: deCentavos(totales.costoRealCentavos),
        costoProvisional: deCentavos(totales.costoProvisionalCentavos),
        perdidas: deCentavos(totales.perdidasCentavos),
        diferencia: deCentavos(cierre.diferenciaCentavos),
        ajustado: deCentavos(cierre.ajustadoCentavos),
        deterioro: deCentavos(cierre.deterioroCentavos),
        absorbido: deCentavos(cierre.absorbidoCentavos),
        aResultados: deCentavos(cierre.aResultadosCentavos),
        documentoAdicionalId: cierre.documentoAdicionalId,
        documentoDeRebajaId: cierre.documentoDeRebajaId,
      });
  }

  async vigenteDe(cicloId: string): Promise<CierreVigente | null> {
    const [fila] = await transaccionEnCurso()
      .select({
        id: cierresDeCiclo.id,
        fecha: cierresDeCiclo.fecha,
        documentoAdicionalId: cierresDeCiclo.documentoAdicionalId,
        documentoDeRebajaId: cierresDeCiclo.documentoDeRebajaId,
      })
      .from(cierresDeCiclo)
      .where(and(eq(cierresDeCiclo.cicloId, cicloId), eq(cierresDeCiclo.estado, 'vigente')))
      .for('update');
    return fila ?? null;
  }

  async marcarRevertido(entrada: { cierreId: string; fecha: string; motivo: string }): Promise<void> {
    await transaccionEnCurso()
      .update(cierresDeCiclo)
      .set({
        estado: 'revertido',
        fechaDeAnulacion: entrada.fecha,
        motivoDeAnulacion: entrada.motivo,
        anuladoEn: new Date(),
        anuladoPor: sql`${deLaTransaccion.usuario()}`,
      })
      .where(eq(cierresDeCiclo.id, entrada.cierreId));
  }
}
