import { asc } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';

/** Un potrero (parcela de Parcelas) que el operador ve, para elegirlo por su código en el Excel. */
export interface PotreroVisible {
  id: string;
  codigo: string;
  nombre: string;
}

/** Lee `parcelas.parcelas`: solo ve las de sus fincas (RLS por alcance). */
export class PotrerosVisiblesDrizzle {
  listar(): Promise<PotreroVisible[]> {
    return transaccionEnCurso()
      .select({ id: parcelas.id, codigo: parcelas.codigo, nombre: parcelas.nombre })
      .from(parcelas)
      .orderBy(asc(parcelas.codigo));
  }
}
