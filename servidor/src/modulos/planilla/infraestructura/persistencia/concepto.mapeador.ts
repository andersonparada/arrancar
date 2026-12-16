import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { ConceptoDto } from '../../aplicacion/dto/concepto.dto.js';
import { advertenciasDeConcepto } from '../../dominio/advertencias-de-concepto.js';
import { Concepto } from '../../dominio/concepto.js';
import { leerArbolDeFormula } from './arbol-de-formula.esquema.js';
import type { Afectaciones } from '../../dominio/naturalezas.js';
import type { conceptos } from './conceptos.tablas.js';

type Fila = typeof conceptos.$inferSelect;

const afectacionesDe = (fila: Fila): Afectaciones => ({
  afectaSeguridadSocial: fila.afectaSeguridadSocial,
  afectaIsr: fila.afectaIsr,
  afectaIndemnizacion: fila.afectaIndemnizacion,
  afectaAguinaldoBono14: fila.afectaAguinaldoBono14,
  afectaVacaciones: fila.afectaVacaciones,
  cuentaParaMinimo: fila.cuentaParaMinimo,
  afectaBaseEmbargable: fila.afectaBaseEmbargable,
});

/** Lo escrito de un concepto, tal como sale de la fila (sin las columnas que llena el sistema). */
function datosDe(fila: Fila, conceptosBaseIds: string[]) {
  return {
    codigo: fila.codigo,
    nombre: fila.nombre,
    nombreEnRecibo: fila.nombreEnRecibo,
    tipo: fila.tipo,
    naturaleza: fila.naturaleza,
    formaDeCalculo: fila.formaDeCalculo,
    referenciaDeProductividad: fila.referenciaDeProductividad,
    valor: fila.valor,
    proporcional: fila.proporcional,
    baseDePorcentaje: fila.baseDePorcentaje,
    conceptosBaseIds,
    unidad: fila.unidad,
    formulaTexto: fila.formulaTexto,
    ordenEnRecibo: fila.ordenEnRecibo,
    imprimir: fila.imprimir,
    activo: fila.activo,
  };
}

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeConcepto = {
  aEntidad(fila: Fila, conceptosBaseIds: string[]): Concepto {
    return Concepto.reconstruir({
      ...datosDe(fila, conceptosBaseIds),
      id: Identificador.desde(fila.id),
      empresaId: Identificador.desde(fila.empresaId),
      claveDeSistema: fila.claveDeSistema,
      formula: fila.formula === null ? null : leerArbolDeFormula(fila.formula),
      usaAfiliacion: fila.usaAfiliacion,
      afectaciones: afectacionesDe(fila),
      afectacionesAjustadas: fila.afectacionesAjustadas,
      motivoDeAjuste: fila.motivoDeAjuste,
    });
  },

  aFila(concepto: Concepto): typeof conceptos.$inferInsert {
    const { id, empresaId, conceptosBaseIds, afectaciones, ...propias } = concepto.instantanea();
    return { ...propias, ...afectaciones, id: id.valor, empresaId: empresaId.valor };
  },

  aDto(fila: Fila, conceptosBaseIds: string[]): ConceptoDto {
    const afectaciones = afectacionesDe(fila);
    return {
      ...datosDe(fila, conceptosBaseIds),
      ...afectaciones,
      id: fila.id,
      claveDeSistema: fila.claveDeSistema,
      usaAfiliacion: fila.usaAfiliacion,
      afectacionesAjustadas: fila.afectacionesAjustadas,
      motivoDeAjuste: fila.motivoDeAjuste,
      advertencias: advertenciasDeConcepto(fila.naturaleza, afectaciones),
    };
  },
};
