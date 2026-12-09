import { BASES_DE_PORCENTAJE, FORMAS_DE_CALCULO, type DatosDeConcepto } from './datos-de-concepto.js';
import {
  ConceptoInvalido,
  NaturalezaDeSistema,
  NaturalezaNoAdmiteTipo,
  ReferenciaDeProductividadRequerida,
} from './errores-de-concepto.js';
import { definicionDeNaturaleza } from './naturalezas.js';

const CODIGO = /^[A-Z0-9_]{1,16}$/;
const VALOR = /^\d{1,10}(\.\d{1,4})?$/;
const ORDEN_MAXIMO = 32000;
/** 100.0000 sin el punto. */
const PORCENTAJE_MAXIMO = 1_000_000n;

/** El valor con sus cuatro decimales y sin ceros a la izquierda (`12` → `12.0000`), sin pasar por `float`. */
export function normalizarValor(valor: string): string {
  const [entera = '0', decimales = ''] = valor.split('.');
  return `${entera.replace(/^0+(?=\d)/, '')}.${decimales.padEnd(4, '0')}`;
}

function textoEn(valor: string | null, campo: string, [minimo, maximo]: [number, number]): string | null {
  const limpio = valor?.trim() || null;
  if (limpio !== null && (limpio.length < minimo || limpio.length > maximo)) {
    throw new ConceptoInvalido(`"${campo}" lleva de ${minimo} a ${maximo} caracteres.`);
  }
  return limpio;
}

function exigirNaturaleza({ naturaleza, tipo }: DatosDeConcepto, esDeSistema: boolean): void {
  const definicion = definicionDeNaturaleza(naturaleza);
  if (!definicion) throw new ConceptoInvalido('La naturaleza del concepto no es válida.');
  if (definicion.tipo !== tipo)
    throw new NaturalezaNoAdmiteTipo(`«${definicion.nombre}» es de tipo ${definicion.tipo}.`);
  if (definicion.soloDeSistema && !esDeSistema) {
    throw new NaturalezaDeSistema(`«${definicion.nombre}» solo la usan los conceptos de sistema.`);
  }
}

function exigirForma({ formaDeCalculo, formulaTexto }: DatosDeConcepto, esDeSistema: boolean): void {
  if (!FORMAS_DE_CALCULO.includes(formaDeCalculo)) throw new ConceptoInvalido('La forma de cálculo no es válida.');
  if (formaDeCalculo === 'sistema' && !esDeSistema) {
    throw new ConceptoInvalido('La forma de cálculo «sistema» es solo de los conceptos de sistema.');
  }
  if ((formaDeCalculo === 'formula') !== (formulaTexto !== null)) {
    throw new ConceptoInvalido('El cálculo por fórmula lleva la fórmula escrita, y los demás no.');
  }
}

function exigirBase({ formaDeCalculo, baseDePorcentaje, conceptosBaseIds }: DatosDeConcepto): void {
  if (formaDeCalculo !== 'porcentaje') {
    if (baseDePorcentaje !== null || conceptosBaseIds.length > 0) {
      throw new ConceptoInvalido('Solo el cálculo por porcentaje lleva una base y conceptos base.');
    }
    return;
  }
  if (baseDePorcentaje === null || !BASES_DE_PORCENTAJE.includes(baseDePorcentaje)) {
    throw new ConceptoInvalido('Elija la base del porcentaje.');
  }
  if ((baseDePorcentaje === 'conceptos') !== conceptosBaseIds.length > 0) {
    throw new ConceptoInvalido('La base «suma de conceptos» lleva los conceptos que suma, y las demás bases no.');
  }
}

function exigirValor({ formaDeCalculo, valor }: DatosDeConcepto): void {
  if (valor === null) return;
  if (!VALOR.test(valor)) throw new ConceptoInvalido('El valor lleva hasta 4 decimales y no es negativo.');
  if (formaDeCalculo === 'porcentaje' && BigInt(normalizarValor(valor).replace('.', '')) > PORCENTAJE_MAXIMO) {
    throw new ConceptoInvalido('Un porcentaje no pasa de 100.');
  }
}

function exigirUnidadYReferencia(datos: DatosDeConcepto): void {
  if ((datos.formaDeCalculo === 'por_unidad') !== (datos.unidad !== null)) {
    throw new ConceptoInvalido('El cálculo por unidad lleva la unidad (quintal, surco, tarea…), y los demás no.');
  }
  const productividad = datos.naturaleza === 'bonificacion_productividad_documentada';
  if (productividad && datos.referenciaDeProductividad === null) throw new ReferenciaDeProductividadRequerida();
  if (!productividad && datos.referenciaDeProductividad !== null) {
    throw new ConceptoInvalido('Solo la bonificación de productividad documentada lleva referencia de productividad.');
  }
}

/** Lo escrito, limpio: sin espacios de más y con el valor en su forma canónica. */
function limpiar(datos: DatosDeConcepto): DatosDeConcepto {
  const nombre = textoEn(datos.nombre, 'Nombre', [1, 80]);
  if (nombre === null) throw new ConceptoInvalido('Escriba el nombre del concepto.');
  if (!CODIGO.test(datos.codigo)) {
    throw new ConceptoInvalido('El código lleva de 1 a 16 letras mayúsculas, dígitos o guion bajo.');
  }
  return {
    ...datos,
    nombre,
    nombreEnRecibo: textoEn(datos.nombreEnRecibo, 'Nombre en el recibo', [1, 40]),
    referenciaDeProductividad: textoEn(datos.referenciaDeProductividad, 'Referencia de productividad', [10, 300]),
    unidad: textoEn(datos.unidad, 'Unidad', [1, 30]),
    formulaTexto: textoEn(datos.formulaTexto, 'Fórmula', [1, 300]),
    valor: datos.valor === null || datos.valor.trim() === '' ? null : datos.valor.trim(),
  };
}

/**
 * Los datos de un concepto, limpios y coherentes entre sí: la naturaleza fija el tipo, cada forma de cálculo pide
 * lo suyo (unidad, base), y la bonificación de productividad su referencia (C5).
 * @param esDeSistema el concepto sembrado por la ley: puede usar la forma `sistema` y las naturalezas del motor.
 * @throws ConceptoInvalido, NaturalezaNoAdmiteTipo, NaturalezaDeSistema o ReferenciaDeProductividadRequerida si algún
 *   dato no cumple (la fórmula la analiza el concepto).
 */
export function validarDatosDeConcepto(datos: DatosDeConcepto, esDeSistema: boolean): DatosDeConcepto {
  const limpios = limpiar(datos);
  exigirNaturaleza(limpios, esDeSistema);
  exigirForma(limpios, esDeSistema);
  exigirBase(limpios);
  exigirValor(limpios);
  exigirUnidadYReferencia(limpios);
  if (!Number.isInteger(limpios.ordenEnRecibo) || limpios.ordenEnRecibo < 0 || limpios.ordenEnRecibo > ORDEN_MAXIMO) {
    throw new ConceptoInvalido(`El orden en el recibo va de 0 a ${ORDEN_MAXIMO}.`);
  }
  return { ...limpios, valor: limpios.valor === null ? null : normalizarValor(limpios.valor) };
}
