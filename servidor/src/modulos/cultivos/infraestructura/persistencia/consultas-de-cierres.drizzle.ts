import { desc, eq } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CierreDeCicloDto } from '../../aplicacion/dto/cierre.dto.js';
import type { ConsultasDeCierres } from '../../aplicacion/puertos/cierres.js';
import { cierresDeCiclo } from './cierres-de-ciclo.tablas.js';

type Fila = typeof cierresDeCiclo.$inferSelect;

function aDto(fila: Fila): CierreDeCicloDto {
  return {
    id: fila.id,
    cicloId: fila.cicloId,
    fecha: fila.fecha,
    estado: fila.estado,
    costoReal: fila.costoReal,
    costoProvisional: fila.costoProvisional,
    perdidas: fila.perdidas,
    diferencia: fila.diferencia,
    ajustado: fila.ajustado,
    deterioro: fila.deterioro,
    absorbido: fila.absorbido,
    aResultados: fila.aResultados,
    documentosDeInventarioIds: [fila.documentoAdicionalId, fila.documentoDeRebajaId].filter(
      (id): id is string => id !== null,
    ),
    fechaDeReversion: fila.fechaDeAnulacion,
    motivoDeReversion: fila.motivoDeAnulacion,
  };
}

/** Lee los cierres con la seguridad por empresa y localidad: los montos completos; el caso de uso los recorta. */
export class ConsultasDeCierresDrizzle implements ConsultasDeCierres {
  async deCiclo(cicloId: string): Promise<CierreDeCicloDto | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(cierresDeCiclo)
      .where(eq(cierresDeCiclo.cicloId, cicloId))
      .orderBy(desc(cierresDeCiclo.creadoEn))
      .limit(1);
    return fila ? aDto(fila) : null;
  }

  async obtener(cierreId: string): Promise<CierreDeCicloDto> {
    const [fila] = await transaccionEnCurso().select().from(cierresDeCiclo).where(eq(cierresDeCiclo.id, cierreId));
    if (!fila) throw new RecursoNoEncontrado('El cierre del ciclo');
    return aDto(fila);
  }
}
