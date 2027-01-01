import { asc, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CalculoDeMermaDto } from '../../aplicacion/dto/ajuste.dto.js';
import { articulos } from './articulos.tablas.js';
import { calculosDeMerma } from './calculos-de-merma.tablas.js';
import { conteos } from './conteos.tablas.js';
import { articulosDelMargen, margenesDeMerma } from './margenes-de-merma.tablas.js';
import { unidades } from './unidades.tablas.js';

const filasDe = (ajusteIds: readonly string[]) =>
  transaccionEnCurso()
    .select({
      calculo: calculosDeMerma,
      respaldo: margenesDeMerma.respaldo,
      valeHasta: margenesDeMerma.valeHasta,
      articuloNombre: articulos.nombre,
      unidadNombre: unidades.nombre,
      numero: conteos.numero,
      fecha: conteos.fecha,
    })
    .from(calculosDeMerma)
    .innerJoin(articulos, eq(articulos.id, calculosDeMerma.articuloId))
    .innerJoin(unidades, eq(unidades.id, articulos.unidadBaseId))
    .innerJoin(articulosDelMargen, eq(articulosDelMargen.id, calculosDeMerma.articuloDelMargenId))
    .innerJoin(margenesDeMerma, eq(margenesDeMerma.id, articulosDelMargen.margenId))
    .leftJoin(conteos, eq(conteos.id, calculosDeMerma.conteoAnteriorId))
    .where(inArray(calculosDeMerma.ajusteId, [...ajusteIds]))
    .orderBy(asc(articulos.nombre));

/** La constancia de la merma de cada ajuste; se piden solo los ajustes que quien consulta ya ve. */
export async function calculosDeLosAjustes(ajusteIds: readonly string[]): Promise<Map<string, CalculoDeMermaDto[]>> {
  const filas = await filasDe(ajusteIds);
  const porAjuste = new Map<string, CalculoDeMermaDto[]>();
  for (const { calculo, numero, fecha, ...nombres } of filas) {
    const { ajusteId, articuloId, porcentaje, vendido, falto, tope, sinMermaPor } = calculo;
    const conteoAnterior = numero === null ? null : { numero, fecha: fecha! };
    const dto = { articuloId, ...nombres, porcentaje, conteoAnterior, vendido, falto, tope, sinMermaPor };
    porAjuste.set(ajusteId, [...(porAjuste.get(ajusteId) ?? []), dto]);
  }
  return porAjuste;
}
