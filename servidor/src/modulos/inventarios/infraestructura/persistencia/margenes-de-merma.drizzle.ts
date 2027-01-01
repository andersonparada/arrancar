import { and, asc, desc, eq, gte, isNull, lte, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { EstadoDeMargen, MargenDeMermaDto } from '../../aplicacion/dto/margen-de-merma.dto.js';
import type {
  CoberturaDeMargen,
  ConsultasDeMargenes,
  MargenGuardado,
  RepositorioDeMargenes,
} from '../../aplicacion/puertos/margenes-de-merma.js';
import { articulos } from './articulos.tablas.js';
import { bodegas } from './bodegas.tablas.js';
import { articulosDelMargen, margenesDeMerma } from './margenes-de-merma.tablas.js';

type Fila = typeof margenesDeMerma.$inferSelect;

const estadoDe = (fila: Fila, hoy: string): EstadoDeMargen => {
  if (fila.anuladoEn) return 'anulado';
  if (hoy < fila.valeDesde) return 'por_empezar';
  return hoy > fila.valeHasta ? 'vencido' : 'vigente';
};

const articulosDe = (margenId: string) =>
  transaccionEnCurso()
    .select({
      articuloId: articulosDelMargen.articuloId,
      articuloCodigo: articulos.codigo,
      articuloNombre: articulos.nombre,
      bodegaId: articulosDelMargen.bodegaId,
      bodegaNombre: bodegas.nombre,
      porcentaje: articulosDelMargen.porcentaje,
      conversion: articulosDelMargen.conversion,
    })
    .from(articulosDelMargen)
    .innerJoin(articulos, eq(articulos.id, articulosDelMargen.articuloId))
    .leftJoin(bodegas, eq(bodegas.id, articulosDelMargen.bodegaId))
    .where(eq(articulosDelMargen.margenId, margenId))
    .orderBy(asc(articulos.codigo), asc(bodegas.nombre));

async function aDto(fila: Fila, hoy: string): Promise<MargenDeMermaDto> {
  const { empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, anuladoPor, anuladoEn, ...datos } = fila;
  return {
    ...datos,
    estado: estadoDe(fila, hoy),
    anuladoEn: anuladoEn?.toISOString() ?? null,
    articulos: await articulosDe(fila.id),
    avisos: [],
  };
}

/** Los márgenes de merma de la empresa; la seguridad por empresa (RLS) oculta los de otras. */
export class MargenesDeMermaDrizzle implements RepositorioDeMargenes, ConsultasDeMargenes {
  async bloquear({ empresaId }: ContextoEmpresa): Promise<void> {
    const clave = `inventarios.mermas:${empresaId}`;
    await transaccionEnCurso().execute(sql`select pg_advisory_xact_lock(hashtextextended(${clave}, 0))`);
  }

  cubiertosEntre(valeDesde: string, valeHasta: string): Promise<CoberturaDeMargen[]> {
    return transaccionEnCurso()
      .select({
        articuloId: articulosDelMargen.articuloId,
        bodegaId: articulosDelMargen.bodegaId,
        articuloNombre: articulos.nombre,
      })
      .from(articulosDelMargen)
      .innerJoin(margenesDeMerma, eq(margenesDeMerma.id, articulosDelMargen.margenId))
      .innerJoin(articulos, eq(articulos.id, articulosDelMargen.articuloId))
      .where(
        and(
          isNull(margenesDeMerma.anuladoEn),
          lte(margenesDeMerma.valeDesde, valeHasta),
          gte(margenesDeMerma.valeHasta, valeDesde),
        ),
      );
  }

  async agregar({ articulos: cubiertos, ...margen }: MargenGuardado): Promise<void> {
    const empresaId = deLaTransaccion.empresa();
    await transaccionEnCurso()
      .insert(margenesDeMerma)
      .values({ ...margen, empresaId });
    await transaccionEnCurso()
      .insert(articulosDelMargen)
      .values(cubiertos.map((articulo) => ({ ...articulo, margenId: margen.id, empresaId })));
  }

  async anular(id: string, { usuarioId, ahora, motivo }: { usuarioId: string; ahora: Date; motivo: string }) {
    await transaccionEnCurso()
      .update(margenesDeMerma)
      .set({ anuladoEn: ahora, anuladoPor: usuarioId, motivoDeAnulacion: motivo })
      .where(eq(margenesDeMerma.id, id));
  }

  async listar(hoy: string): Promise<MargenDeMermaDto[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(margenesDeMerma)
      .orderBy(desc(margenesDeMerma.valeDesde), desc(margenesDeMerma.creadoEn));
    const margenes: MargenDeMermaDto[] = [];
    for (const fila of filas) margenes.push(await aDto(fila, hoy));
    return margenes;
  }

  async obtener(id: string, hoy: string): Promise<MargenDeMermaDto> {
    const [fila] = await transaccionEnCurso().select().from(margenesDeMerma).where(eq(margenesDeMerma.id, id));
    if (!fila) throw new RecursoNoEncontrado('El porcentaje de merma');
    return aDto(fila, hoy);
  }
}
