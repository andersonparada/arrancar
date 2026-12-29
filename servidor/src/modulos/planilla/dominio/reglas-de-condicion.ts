import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { conceptoNormalizado } from './conceptos-de-puesto.js';
import {
  TOPE_DE_CONCEPTOS_POR_CONDICION,
  type ConceptoDeCondicion,
  type DatosDeCondicion,
} from './datos-de-condicion.js';
import { CLASES_DE_TRABAJO, DESTINOS_DEL_COSTO, JORNADAS, TIPOS_DE_PAGO, sinSalarioBase } from './datos-de-puesto.js';
import { TrabajadorInvalido } from './errores-de-trabajador.js';
import { esFechaIso } from './fecha-iso.js';
import { SIN_SALARIO, UNIDADES_POR_TIPO, conDecimales, textoAcotado } from './reglas-de-puesto.js';
import { ACTIVIDADES_DE_SALARIO_MINIMO } from './salario-minimo.js';

const SALARIO = /^\d{1,12}(\.\d{1,2})?$/;
const HORAS = /^\d{1,2}(\.\d)?$/;
const HORAS_MAXIMAS = 48;

function exigirOpcion(valor: string, validas: readonly string[], campo: string): void {
  if (!validas.includes(valor)) throw new TrabajadorInvalido(`"${campo}" no es una opción válida.`);
}

/** El salario con dos decimales (cero o más), o `null` si no lleva. */
function salarioValido({ tipoDePago, salarioBase, unidadDelSalario }: DatosDeCondicion): string | null {
  if (sinSalarioBase(tipoDePago)) {
    if (salarioBase !== null) throw new TrabajadorInvalido(SIN_SALARIO[tipoDePago]!);
    return null;
  }
  if (salarioBase === null || unidadDelSalario === null) {
    throw new TrabajadorInvalido('Escriba el salario base y su unidad.');
  }
  if (!SALARIO.test(salarioBase) || aCentavos(salarioBase) < 0) {
    throw new TrabajadorInvalido('El salario base lleva hasta 2 decimales y no es negativo.');
  }
  exigirOpcion(unidadDelSalario, UNIDADES_POR_TIPO[tipoDePago], 'Unidad del salario de este tipo de pago');
  return conDecimales(salarioBase, 2);
}

function horasValidas({ jornada, horasSemanales }: DatosDeCondicion): string | null {
  if ((jornada === 'parcial') !== (horasSemanales !== null)) {
    throw new TrabajadorInvalido('La jornada parcial lleva sus horas semanales, y las demás jornadas no.');
  }
  if (horasSemanales === null) return null;
  if (!HORAS.test(horasSemanales) || Number(horasSemanales) <= 0 || Number(horasSemanales) >= HORAS_MAXIMAS) {
    throw new TrabajadorInvalido(`Las horas semanales son más de 0 y menos de ${HORAS_MAXIMAS}.`);
  }
  return conDecimales(horasSemanales, 1);
}

function conceptoDeCondicion(concepto: ConceptoDeCondicion): ConceptoDeCondicion {
  const { consentimientoEn } = concepto;
  if (consentimientoEn !== null && !esFechaIso(consentimientoEn)) {
    throw new TrabajadorInvalido('La fecha del consentimiento no es una fecha válida.');
  }
  return { ...concepto, ...conceptoNormalizado(concepto) };
}

/** Los conceptos normalizados, sin repetir y sin pasar del tope. */
export function normalizarConceptosDeCondicion(conceptos: readonly ConceptoDeCondicion[]): ConceptoDeCondicion[] {
  if (conceptos.length > TOPE_DE_CONCEPTOS_POR_CONDICION) {
    throw new TrabajadorInvalido(`Una condición admite hasta ${TOPE_DE_CONCEPTOS_POR_CONDICION} conceptos.`);
  }
  if (new Set(conceptos.map(({ conceptoId }) => conceptoId)).size !== conceptos.length) {
    throw new TrabajadorInvalido('Un concepto no puede repetirse en la condición.');
  }
  return conceptos.map(conceptoDeCondicion);
}

function exigirOpciones(datos: DatosDeCondicion): void {
  exigirOpcion(datos.actividad, ACTIVIDADES_DE_SALARIO_MINIMO, 'Actividad');
  exigirOpcion(datos.tipoDePago, TIPOS_DE_PAGO, 'Tipo de pago');
  exigirOpcion(datos.jornada, JORNADAS, 'Jornada');
  exigirOpcion(datos.destinoDelCosto, DESTINOS_DEL_COSTO, 'Destino del costo');
  exigirOpcion(datos.claseDeTrabajo, CLASES_DE_TRABAJO, 'Clase de trabajo');
}

/**
 * Los datos revisados y limpios (textos recortados, números normalizados).
 * @throws TrabajadorInvalido si un dato no cumple las reglas.
 */
export function validarDatosDeCondicion(datos: DatosDeCondicion): DatosDeCondicion {
  if (!esFechaIso(datos.vigenteDesde)) throw new TrabajadorInvalido('La fecha de vigencia no es una fecha válida.');
  exigirOpciones(datos);
  const nombre = textoAcotado(datos.nombreDelPuesto, 'Puesto', 80);
  if (nombre === null) throw new TrabajadorInvalido('Elija el puesto.');
  return {
    ...datos,
    nombreDelPuesto: nombre,
    salarioBase: salarioValido(datos),
    unidadDelSalario: sinSalarioBase(datos.tipoDePago) ? null : datos.unidadDelSalario,
    horasSemanales: horasValidas(datos),
    conceptos: normalizarConceptosDeCondicion(datos.conceptos),
  };
}
