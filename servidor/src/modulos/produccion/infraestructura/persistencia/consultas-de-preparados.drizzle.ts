import { eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { documentos } from '../../../inventarios/infraestructura/persistencia/documentos.tablas.js';
import { movimientos } from '../../../inventarios/infraestructura/persistencia/movimientos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import type { ConsultasDePreparados, SumaDePreparados } from '../../aplicacion/puertos/consultas-de-preparados.js';
import { preparaciones } from './preparaciones.tablas.js';
import { recetas } from './recetas.tablas.js';
import { versiones } from './versiones.tablas.js';

/** Las salidas vigentes de los ingredientes de cada línea preparada, desde esa fecha. */
const salidas = (desde: string | null) => sql`select ${preparaciones.cantidad} as cantidad,
    -sum(${movimientos.costoTotal}) as costo
  from ${preparaciones}
  join ${versiones} on ${versiones.id} = ${preparaciones.versionId}
  join ${movimientos} on ${movimientos.lineaDeOrigenId} = ${preparaciones.lineaDeVentaId}
    and ${movimientos.tipo} = 'salida' and ${movimientos.vigente}
  join ${documentos} on ${documentos.id} = ${movimientos.documentoId} and ${documentos.estado} = 'vigente'
  where ${preparaciones.vigente} ${desde ? sql`and ${movimientos.fecha} >= ${desde}::date` : sql``}`;

export class ConsultasDePreparadosDrizzle implements ConsultasDePreparados {
  async unidadDe(recetaId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: unidades.nombre })
      .from(recetas)
      .innerJoin(articulos, eq(articulos.id, recetas.articuloId))
      .innerJoin(unidades, eq(unidades.id, articulos.unidadBaseId))
      .where(eq(recetas.id, recetaId));
    return fila?.nombre ?? null;
  }

  /** Con la seguridad por bodega: solo cuenta lo que salió de las que ve quien pregunta. */
  async sumar(recetaId: string, desde: string | null): Promise<SumaDePreparados> {
    const { rows } = await transaccionEnCurso().execute<{ cantidad: string; costo: string }>(sql`
      select coalesce(sum(l.cantidad), 0)::text as cantidad, coalesce(sum(l.costo), 0)::text as costo
        from (${salidas(desde)} and ${versiones.recetaId} = ${recetaId} group by ${preparaciones.id}) l`);
    return rows[0]!;
  }
}
