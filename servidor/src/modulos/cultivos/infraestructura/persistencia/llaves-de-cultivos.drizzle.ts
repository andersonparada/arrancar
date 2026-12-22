import { asc } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import type { LlaveDeCultivos, LlavesDeCultivos } from '../../aplicacion/puertos/carga-inicial.js';
import { cultivos } from './cultivos.tablas.js';

/** Los cultivos y las localidades que el operador ve: las llaves de los roles contables de Cultivos. */
export class LlavesDeCultivosDrizzle implements LlavesDeCultivos {
  cultivos(): Promise<LlaveDeCultivos[]> {
    return transaccionEnCurso()
      .select({ id: cultivos.id, nombre: cultivos.nombre, activo: cultivos.activo })
      .from(cultivos)
      .orderBy(asc(cultivos.nombre));
  }

  localidades(): Promise<LlaveDeCultivos[]> {
    return transaccionEnCurso()
      .select({ id: localidades.id, nombre: localidades.nombre, activo: localidades.activo })
      .from(localidades)
      .orderBy(asc(localidades.nombre));
  }
}
