import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { TOPE_DE_CONCEPTOS_POR_PUESTO, type ConceptoDePuesto, type TipoDePago } from './datos-de-puesto.js';
import type { FormaDeCalculo } from './datos-de-concepto.js';
import { ConceptoNoAdmitidoEnPuesto, PuestoInvalido } from './errores-de-puesto.js';
import { normalizarValor } from './reglas-de-concepto.js';
import { conDecimales } from './reglas-de-puesto.js';
import type { Naturaleza, TipoDeConcepto } from './naturalezas.js';

const VALOR = /^\d{1,10}(\.\d{1,4})?$/;
const CANTIDAD = /^\d{1,8}(\.\d{1,2})?$/;

/** Las claves de los conceptos de ley que el puesto propone de oficio, según cómo se paga (§3.6). */
export const CLAVES_DE_OFICIO: Readonly<Record<TipoDePago, readonly string[]>> = {
  sueldo: ['sueldo_ordinario'],
  jornal: ['jornal'],
  destajo: ['destajo'],
  mixto: ['jornal', 'destajo'],
  // La comisión se anota cada vez: un monto igual cada mes sería sueldo (PL-COM).
  comision: [],
};

/** Lo que el puesto necesita saber de un concepto del catálogo para admitirlo. */
export interface InformacionDeConcepto {
  id: string;
  codigo: string;
  nombre: string;
  tipo: TipoDeConcepto;
  naturaleza: Naturaleza;
  formaDeCalculo: FormaDeCalculo;
  claveDeSistema: string | null;
  activo: boolean;
}

/** El valor con 4 decimales y la cantidad con 2, o error si no cumplen su formato. */
export function conceptoNormalizado({ conceptoId, valor, cantidad }: ConceptoDePuesto): ConceptoDePuesto {
  if (valor !== null && !VALOR.test(valor)) {
    throw new PuestoInvalido('El valor de un concepto lleva hasta 4 decimales y no es negativo.');
  }
  if (cantidad !== null && (!CANTIDAD.test(cantidad) || aCentavos(cantidad) <= 0)) {
    throw new PuestoInvalido('La cantidad de un concepto es mayor que cero y lleva hasta 2 decimales.');
  }
  return {
    conceptoId,
    valor: valor === null ? null : normalizarValor(valor),
    cantidad: cantidad === null ? null : conDecimales(cantidad, 2),
  };
}

/**
 * Los conceptos con sus números normalizados, sin repetir ninguno y sin pasar del tope.
 * @throws PuestoInvalido si hay un concepto repetido, demasiados, o un valor o cantidad mal escritos.
 */
export function normalizarConceptosDePuesto(conceptos: readonly ConceptoDePuesto[]): ConceptoDePuesto[] {
  if (conceptos.length > TOPE_DE_CONCEPTOS_POR_PUESTO) {
    throw new PuestoInvalido(`Un puesto admite hasta ${TOPE_DE_CONCEPTOS_POR_PUESTO} conceptos.`);
  }
  if (new Set(conceptos.map(({ conceptoId }) => conceptoId)).size !== conceptos.length) {
    throw new PuestoInvalido('Un concepto no puede repetirse en el puesto.');
  }
  return conceptos.map(conceptoNormalizado);
}

/** Por qué un concepto no se admite en un puesto, o `null` si se admite. `yaEstaba`: ya era del puesto. */
export function motivoDeNoAdmitir(concepto: InformacionDeConcepto, yaEstaba: boolean): string | null {
  if (concepto.tipo !== 'ingreso')
    return 'solo los ingresos se proponen en un puesto: los descuentos y el ISR van en la persona';
  if (concepto.naturaleza === 'especie_alimentos_campo' || concepto.naturaleza === 'ventaja_economica') {
    return 'la especie es opcional por trabajador: se asigna en su condición';
  }
  if (concepto.formaDeCalculo === 'sistema') return 'lo calcula el motor de la planilla: no se asigna';
  if (!concepto.activo && !yaEstaba) return 'está inactivo';
  return null;
}

/** Las horas ordinarias solo nacen del día de la cuadrilla: con cantidad fija se pagarían sin haberlas trabajado. */
const motivoDeLaCantidad = (concepto: InformacionDeConcepto, cantidad: string | null): string | null =>
  concepto.claveDeSistema === 'hora_ordinaria' && cantidad !== null
    ? 'las horas ordinarias salen de lo que se anota cada día y no llevan cantidad fija'
    : null;

/**
 * Cada concepto debe ser un ingreso admitido (sin especie, ISR, descuentos ni conceptos de sistema; uno inactivo solo
 * si el puesto ya lo tenía).
 * @throws ConceptoNoAdmitidoEnPuesto con el nombre del primero que no se admite.
 */
export function exigirConceptosAdmitidos(
  conceptos: readonly ConceptoDePuesto[],
  catalogo: ReadonlyMap<string, InformacionDeConcepto>,
  previos: ReadonlySet<string>,
): void {
  for (const { conceptoId, cantidad } of conceptos) {
    const concepto = catalogo.get(conceptoId);
    const motivo = concepto
      ? (motivoDeLaCantidad(concepto, cantidad) ?? motivoDeNoAdmitir(concepto, previos.has(conceptoId)))
      : 'no existe';
    if (motivo !== null) {
      throw new ConceptoNoAdmitidoEnPuesto(
        `«${concepto?.nombre ?? 'El concepto'}» no se admite en un puesto: ${motivo}.`,
      );
    }
  }
}
