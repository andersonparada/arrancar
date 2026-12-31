import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import type { ConsultasDeRecetas } from '../../aplicacion/puertos/consultas-de-recetas.js';
import type { FiltrosDeRecetas, RecetaDto, RecetaEnListaDto, VersionDto } from '../../aplicacion/dto/receta.dto.js';
import type { Version } from '../../dominio/receta.js';
import { productoDeLaReceta } from './nombres-de-productos.consulta.js';
import { recetas } from './recetas.tablas.js';
import { versionesDe } from './versiones.drizzle.js';

interface Nombres {
  articulos: Map<string, { codigo: string; nombre: string }>;
  unidades: Map<string, string>;
}

async function nombresDe(versiones: Version[], productoId: string | null): Promise<Nombres> {
  const ingredientes = versiones.flatMap((v) => v.renglones.flatMap((r) => r.articulos));
  const transaccion = transaccionEnCurso();
  const filas = await transaccion
    .select({ id: articulos.id, codigo: articulos.codigo, nombre: articulos.nombre })
    .from(articulos)
    .where(inArray(articulos.id, [...(productoId ? [productoId] : []), ...ingredientes.map((a) => a.articuloId)]));
  const unidadIds = [...versiones.map((v) => v.unidadId), ...ingredientes.map((a) => a.unidadId)];
  const deUnidades = unidadIds.length
    ? await transaccion
        .select({ id: unidades.id, nombre: unidades.nombre })
        .from(unidades)
        .where(inArray(unidades.id, unidadIds))
    : [];
  return {
    articulos: new Map(filas.map((fila) => [fila.id, fila])),
    unidades: new Map(deUnidades.map((fila) => [fila.id, fila.nombre])),
  };
}

function aVersionDto({ recetaId: _r, renglones, ...version }: Version, nombres: Nombres): VersionDto {
  return {
    ...version,
    unidadNombre: nombres.unidades.get(version.unidadId) ?? '',
    renglones: renglones.map(({ id, articulos: suyos, ...renglon }, posicion) => ({
      ...renglon,
      id: id!,
      orden: posicion + 1,
      articulos: suyos.map((a) => ({
        ...a,
        articuloCodigo: nombres.articulos.get(a.articuloId)?.codigo ?? '',
        articuloNombre: nombres.articulos.get(a.articuloId)?.nombre ?? '',
        unidadNombre: nombres.unidades.get(a.unidadId) ?? '',
      })),
    })),
  };
}

/** Con varios productos no hay un artículo: se nombran los principales. */
async function nombreDeLosProductos(recetaId: string): Promise<string> {
  const [fila] = await transaccionEnCurso()
    .select({ nombre: productoDeLaReceta })
    .from(recetas)
    .leftJoin(articulos, eq(articulos.id, recetas.articuloId))
    .where(eq(recetas.id, recetaId));
  return fila?.nombre ?? '';
}

const columnasDeLista = (hoy: string) => ({
  id: recetas.id,
  nombre: recetas.nombre,
  articuloId: recetas.articuloId,
  rinde: recetas.rinde,
  articuloNombre: productoDeLaReceta,
  seHace: recetas.seHace,
  activa: recetas.activa,
  versionVigente: sql<number | null>`(select v.numero from produccion.versiones v where v.receta_id = ${recetas.id}
    and v.estado = 'publicada' and v.vigente_desde <= ${hoy} order by v.vigente_desde desc limit 1)`,
  tieneBorrador: sql<boolean>`exists (select 1 from produccion.versiones v
    where v.receta_id = ${recetas.id} and v.estado = 'borrador')`,
});

export class ConsultasDeRecetasDrizzle implements ConsultasDeRecetas {
  async listar({ incluirInactivas, articuloId }: FiltrosDeRecetas, hoy: string): Promise<RecetaEnListaDto[]> {
    return transaccionEnCurso()
      .select(columnasDeLista(hoy))
      .from(recetas)
      .leftJoin(articulos, eq(articulos.id, recetas.articuloId))
      .where(
        and(
          incluirInactivas ? undefined : eq(recetas.activa, true),
          articuloId ? eq(recetas.articuloId, articuloId) : undefined,
        ),
      )
      .orderBy(asc(recetas.nombre), asc(recetas.id));
  }

  async obtener(id: string): Promise<RecetaDto> {
    const [fila] = await transaccionEnCurso().select().from(recetas).where(eq(recetas.id, id));
    if (!fila) throw new RecursoNoEncontrado('La receta');
    const versiones = await versionesDe(id);
    const nombres = await nombresDe(versiones, fila.articuloId);
    const producto = fila.articuloId ? nombres.articulos.get(fila.articuloId) : undefined;
    const { empresaId: _e, creadoEn: _c, creadoPor: _p, actualizadoEn: _a, actualizadoPor: _q, ...receta } = fila;
    return {
      ...receta,
      articuloCodigo: producto?.codigo ?? '',
      articuloNombre: producto?.nombre ?? (await nombreDeLosProductos(id)),
      versiones: versiones.map((version) => aVersionDto(version, nombres)),
    };
  }
}
