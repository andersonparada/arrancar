import { desc } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CambioDeCierreDto } from '../../aplicacion/dto/cierre.dto.js';
import type { CierresDeGanaderia } from '../../aplicacion/puertos/cierres-de-ganaderia.js';
import type { CambioDeCierre } from '../../dominio/cierre.js';
import { cierres } from './cierres.tablas.js';

type Fila = typeof cierres.$inferSelect;

function aDto(fila: Fila): CambioDeCierreDto {
  const { id, accion, cerradoHasta, motivo, creadoEn, creadoPor } = fila;
  return { id, accion, cerradoHasta, motivo, creadoEn: creadoEn.toISOString(), creadoPor };
}

/** El historial de cierres de la empresa de la transacción (RLS por empresa); solo se agrega. */
export class CierresDeGanaderiaDrizzle implements CierresDeGanaderia {
  async fechaVigente(): Promise<string | null> {
    const [ultima] = await transaccionEnCurso()
      .select({ cerradoHasta: cierres.cerradoHasta })
      .from(cierres)
      .orderBy(desc(cierres.creadoEn), desc(cierres.id))
      .limit(1);
    return ultima?.cerradoHasta ?? null;
  }

  async historial(): Promise<CambioDeCierreDto[]> {
    const filas = await transaccionEnCurso().select().from(cierres).orderBy(desc(cierres.creadoEn), desc(cierres.id));
    return filas.map(aDto);
  }

  async agregar({ accion, cerradoHasta, motivo }: CambioDeCierre): Promise<CambioDeCierreDto> {
    const [fila] = await transaccionEnCurso()
      .insert(cierres)
      .values({ empresaId: deLaTransaccion.empresa(), accion, cerradoHasta, motivo })
      .returning();
    if (!fila) throw new Error('No se pudo registrar el cierre.');
    return aDto(fila);
  }
}
