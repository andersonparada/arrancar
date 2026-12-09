import { inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeConceptosDelPuesto } from '../../aplicacion/puertos/consultas-de-conceptos-del-puesto.js';
import type { InformacionDeConcepto } from '../../dominio/conceptos-de-puesto.js';
import { conceptos } from './conceptos.tablas.js';

const columnas = {
  id: conceptos.id,
  codigo: conceptos.codigo,
  nombre: conceptos.nombre,
  tipo: conceptos.tipo,
  naturaleza: conceptos.naturaleza,
  formaDeCalculo: conceptos.formaDeCalculo,
  claveDeSistema: conceptos.claveDeSistema,
  activo: conceptos.activo,
};

/** Lee del catálogo de conceptos de la empresa (RLS) lo que el puesto necesita para admitirlos. */
export class ConsultasDeConceptosDelPuestoDrizzle implements ConsultasDeConceptosDelPuesto {
  porIds(ids: readonly string[]): Promise<InformacionDeConcepto[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return transaccionEnCurso()
      .select(columnas)
      .from(conceptos)
      .where(inArray(conceptos.id, [...new Set(ids)]));
  }

  porClaves(claves: readonly string[]): Promise<InformacionDeConcepto[]> {
    return transaccionEnCurso()
      .select(columnas)
      .from(conceptos)
      .where(inArray(conceptos.claveDeSistema, [...claves]));
  }
}
