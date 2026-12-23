import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LectorDeConceptosDeCalculo } from '../../aplicacion/puertos/puertos-de-calculo.js';
import type { ConceptoDeCalculo } from '../../dominio/calculo/entrada.js';
import { leerArbolDeFormula } from './arbol-de-formula.esquema.js';
import { conceptosBase } from './conceptos-base.tablas.js';
import { conceptos } from './conceptos.tablas.js';

type Fila = typeof conceptos.$inferSelect;

const afectacionesDe = (fila: Fila): ConceptoDeCalculo['afectaciones'] => ({
  afectaSeguridadSocial: fila.afectaSeguridadSocial,
  afectaIsr: fila.afectaIsr,
  afectaIndemnizacion: fila.afectaIndemnizacion,
  afectaAguinaldoBono14: fila.afectaAguinaldoBono14,
  afectaVacaciones: fila.afectaVacaciones,
  cuentaParaMinimo: fila.cuentaParaMinimo,
  afectaBaseEmbargable: fila.afectaBaseEmbargable,
});

function conceptoDeCalculo(fila: Fila, base: readonly string[]): ConceptoDeCalculo {
  return {
    id: fila.id,
    codigo: fila.codigo,
    nombre: fila.nombre,
    claveDeSistema: fila.claveDeSistema,
    tipo: fila.tipo,
    naturaleza: fila.naturaleza,
    formaDeCalculo: fila.formaDeCalculo,
    valor: fila.valor,
    proporcional: fila.proporcional,
    baseDePorcentaje: fila.baseDePorcentaje,
    conceptosBaseIds: base,
    formula: fila.formula === null ? null : leerArbolDeFormula(fila.formula),
    afectaciones: afectacionesDe(fila),
    ordenEnRecibo: fila.ordenEnRecibo,
  };
}

/** Lee el catálogo de conceptos de la empresa (la seguridad por empresa, RLS, limita lo que se ve). */
export class LectorDeConceptosDeCalculoDrizzle implements LectorDeConceptosDeCalculo {
  async todos(): Promise<ConceptoDeCalculo[]> {
    const transaccion = transaccionEnCurso();
    const filas = await transaccion.select().from(conceptos);
    const bases = await transaccion.select().from(conceptosBase);
    const basesPorConcepto = new Map<string, string[]>();
    for (const { conceptoId, conceptoBaseId } of bases) {
      basesPorConcepto.set(conceptoId, [...(basesPorConcepto.get(conceptoId) ?? []), conceptoBaseId]);
    }
    return filas.map((fila) => conceptoDeCalculo(fila, basesPorConcepto.get(fila.id) ?? []));
  }
}
