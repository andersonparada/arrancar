import { and, asc, eq } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DesteteDeCamadaDto } from '../../aplicacion/dto/destete-de-camada.dto.js';
import type {
  DesteteGuardado,
  RepositorioDestetesDeCamada,
} from '../../aplicacion/puertos/repositorio-de-destetes-de-camada.js';
import { DesteteDeCamada } from '../../dominio/destete-de-camada.js';
import { destetesDeCamada as tabla } from './destetes-de-camada.tablas.js';

type Fila = typeof tabla.$inferSelect;

function aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila) {
  return DesteteDeCamada.reconstruir({
    ...campos,
    id: Identificador.desde(id),
    empresaId: Identificador.desde(empresaId),
  });
}

function aDto(fila: Fila): DesteteDeCamadaDto {
  const { id, madreId, partoId, fecha, cabezas, pesoTotalKg, sinDestetados } = fila;
  const { loteDeOrigenId, loteDeDestinoId, estado, anuladoEn, motivoDeAnulacion } = fila;
  return {
    ...{ id, madreId, partoId, fecha, cabezas, pesoTotalKg, sinDestetados },
    ...{ loteDeOrigenId, loteDeDestinoId, estado, motivoDeAnulacion, anuladoEn: anuladoEn?.toISOString() ?? null },
  };
}

export class DestetesDeCamadaDrizzle implements RepositorioDestetesDeCamada {
  private async fila(id: string): Promise<Fila | null> {
    const [fila] = await transaccionEnCurso().select().from(tabla).where(eq(tabla.id, id));
    return fila ?? null;
  }

  async buscar(id: string): Promise<DesteteDeCamada | null> {
    const fila = await this.fila(id);
    return fila ? aEntidad(fila) : null;
  }

  async obtener(id: string): Promise<DesteteDeCamadaDto> {
    const fila = await this.fila(id);
    if (!fila) throw new RecursoNoEncontrado('El destete');
    return aDto(fila);
  }

  async buscarPorClave(claveDeCaptura: string): Promise<DesteteGuardado | null> {
    const [fila] = await transaccionEnCurso().select().from(tabla).where(eq(tabla.claveDeCaptura, claveDeCaptura));
    return fila ? { destete: aEntidad(fila), registradoPor: fila.creadoPor } : null;
  }

  async vigenteDelParto(partoId: string): Promise<DesteteDeCamada | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(tabla)
      .where(and(eq(tabla.partoId, partoId), eq(tabla.estado, 'vigente')));
    return fila ? aEntidad(fila) : null;
  }

  async deLaMadre(madreId: string): Promise<DesteteDeCamadaDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(tabla)
      .where(eq(tabla.madreId, madreId))
      .orderBy(asc(tabla.fecha), asc(tabla.id));
    return filas.map(aDto);
  }

  async agregar(destete: DesteteDeCamada): Promise<boolean> {
    const { id, empresaId, ...datos } = destete.instantanea();
    const filas = await transaccionEnCurso()
      .insert(tabla)
      .values({ ...datos, id: id.valor, empresaId: empresaId.valor })
      .onConflictDoNothing()
      .returning({ id: tabla.id });
    return filas.length > 0;
  }

  async guardarAnulacion(destete: DesteteDeCamada): Promise<void> {
    const { id, estado, anuladoEn, anuladoPor, motivoDeAnulacion } = destete.instantanea();
    await transaccionEnCurso()
      .update(tabla)
      .set({ estado, anuladoEn, anuladoPor, motivoDeAnulacion })
      .where(eq(tabla.id, id.valor));
  }
}
