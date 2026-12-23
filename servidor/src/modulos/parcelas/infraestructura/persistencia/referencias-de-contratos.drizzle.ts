import { and, eq, ilike, or } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { ReferenciasDeContratos } from '../../aplicacion/puertos/contratos.js';

/** Lee los terceros (de la cuenta) y lo de Inventarios (de la empresa): la seguridad (RLS) deja ver solo lo propio. */
export class ReferenciasDeContratosDrizzle implements ReferenciasDeContratos {
  async nombreDelTercero(terceroId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: terceros.nombreMostrar })
      .from(terceros)
      .where(and(eq(terceros.id, terceroId), eq(terceros.activo, true)));
    return fila?.nombre ?? null;
  }

  async articuloActivo(articuloId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: articulos.id })
      .from(articulos)
      .where(and(eq(articulos.id, articuloId), eq(articulos.activo, true)));
    return filas.length > 0;
  }

  async unidadActiva(unidadId: string): Promise<{ nombre: string; simbolo: string } | null> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: unidades.nombre, simbolo: unidades.simbolo })
      .from(unidades)
      .where(and(eq(unidades.id, unidadId), eq(unidades.activo, true)));
    return fila ?? null;
  }

  async terceroPorNitONombre(texto: string): Promise<string | null> {
    const filas = await transaccionEnCurso()
      .select({ id: terceros.id })
      .from(terceros)
      .where(
        and(
          eq(terceros.activo, true),
          or(eq(terceros.nit, texto.toUpperCase()), ilike(terceros.nombreMostrar, texto.replace(/[\\%_]/g, '\\$&'))),
        ),
      )
      .limit(2);
    return filas.length === 1 ? (filas[0]?.id ?? null) : null;
  }
}
