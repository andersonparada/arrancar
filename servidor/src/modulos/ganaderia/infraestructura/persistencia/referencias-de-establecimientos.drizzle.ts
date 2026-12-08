import { asc, eq } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  LocalidadesVisibles,
  LocalidadVisible,
  TercerosDeLaCuenta,
} from '../../aplicacion/puertos/referencias-de-establecimientos.js';

/** Lee `empresas.localidades`: solo ve las del operador (RLS por alcance), existan o no otras. */
export class LocalidadesVisiblesDrizzle implements LocalidadesVisibles {
  async exigir(localidadId: string): Promise<void> {
    const [fila] = await transaccionEnCurso()
      .select({ id: localidades.id })
      .from(localidades)
      .where(eq(localidades.id, localidadId));
    if (!fila) throw new RecursoNoEncontrado('La localidad');
  }

  listar(): Promise<LocalidadVisible[]> {
    return transaccionEnCurso()
      .select({ id: localidades.id, codigo: localidades.codigo, nombre: localidades.nombre })
      .from(localidades)
      .orderBy(asc(localidades.nombre));
  }
}

/** Lee `terceros.terceros`: la seguridad por cuenta (RLS) oculta los de otras cuentas. */
export class TercerosDeLaCuentaDrizzle implements TercerosDeLaCuenta {
  async nombreDe(terceroId: string): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: terceros.nombreMostrar })
      .from(terceros)
      .where(eq(terceros.id, terceroId));
    if (!fila) throw new RecursoNoEncontrado('El tercero');
    return fila.nombre;
  }
}
