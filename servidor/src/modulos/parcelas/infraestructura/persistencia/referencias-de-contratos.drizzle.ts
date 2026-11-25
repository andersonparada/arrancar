import { and, eq, ilike, or } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { ReferenciasDeContratos } from '../../aplicacion/puertos/contratos.js';

/** Lee los terceros, que son de la cuenta: la seguridad por cuenta (RLS) deja ver solo los de la empresa activa. */
export class ReferenciasDeContratosDrizzle implements ReferenciasDeContratos {
  async nombreDelTercero(terceroId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: terceros.nombreMostrar })
      .from(terceros)
      .where(and(eq(terceros.id, terceroId), eq(terceros.activo, true)));
    return fila?.nombre ?? null;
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
