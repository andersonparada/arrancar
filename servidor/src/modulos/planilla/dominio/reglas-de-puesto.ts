import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import {
  CLASES_DE_TRABAJO,
  DESTINOS_DEL_COSTO,
  JORNADAS,
  PERIODICIDADES,
  NATURALEZAS_DE_LA_LABOR,
  TIPOS_DE_PAGO,
  UNIDADES_DEL_SALARIO,
  type DatosDePuesto,
  sinSalarioBase,
  type TipoDePago,
  type UnidadDelSalario,
} from './datos-de-puesto.js';
import { PuestoInvalido } from './errores-de-puesto.js';
import { ACTIVIDADES_DE_SALARIO_MINIMO } from './salario-minimo.js';

const SALARIO = /^\d{1,12}(\.\d{1,2})?$/;
const HORAS = /^\d{1,2}(\.\d)?$/;
const HORAS_MAXIMAS = 48;

/** Qué decir al escribirle salario a quien no lo lleva. */
export const SIN_SALARIO: Partial<Record<TipoDePago, string>> = {
  destajo: 'El destajo no lleva salario base: se paga por unidad.',
  comision: 'Quien cobra solo comisión no lleva salario base: se paga lo que anote como comisión.',
};

/** Qué unidades admite el salario de cada tipo de pago (§21.3); el destajo no lleva salario. */
export const UNIDADES_POR_TIPO: Record<TipoDePago, readonly UnidadDelSalario[]> = {
  sueldo: ['mes', 'quincena', 'semana'],
  jornal: ['dia', 'hora'],
  destajo: [],
  comision: [],
  mixto: UNIDADES_DEL_SALARIO,
};

/** El número con exactamente esos decimales y sin ceros a la izquierda (`12` → `12.00`), sin pasar por `float`. */
export function conDecimales(numero: string, decimales: number): string {
  const [entera = '0', fraccion = ''] = numero.split('.');
  return `${entera.replace(/^0+(?=\d)/, '')}.${fraccion.padEnd(decimales, '0')}`;
}

/** Recorta el texto; si queda vacío, es `null`; si pasa del largo, error. */
export function textoAcotado(valor: string | null, campo: string, maximo: number): string | null {
  const limpio = valor?.trim() || null;
  if (limpio !== null && limpio.length > maximo) {
    throw new PuestoInvalido(`"${campo}" admite hasta ${maximo} caracteres.`);
  }
  return limpio;
}

function exigirOpcion(valor: string, validas: readonly string[], campo: string): void {
  if (!validas.includes(valor)) throw new PuestoInvalido(`"${campo}" no es una opción válida.`);
}

function exigirOpciones(datos: DatosDePuesto): void {
  exigirOpcion(datos.actividad, ACTIVIDADES_DE_SALARIO_MINIMO, 'Actividad');
  exigirOpcion(datos.tipoDePago, TIPOS_DE_PAGO, 'Tipo de pago');
  exigirOpcion(datos.periodicidad, PERIODICIDADES, 'Periodicidad');
  exigirOpcion(datos.jornada, JORNADAS, 'Jornada');
  exigirOpcion(datos.destinoDelCosto, DESTINOS_DEL_COSTO, 'Destino del costo');
  exigirOpcion(datos.claseDeTrabajo, CLASES_DE_TRABAJO, 'Clase de trabajo');
  exigirOpcion(datos.naturalezaDeLaLabor, NATURALEZAS_DE_LA_LABOR, 'Naturaleza de la labor');
}

/** El salario con dos decimales (mayor que cero), o `null` si no lleva. */
function salarioValido(salario: string | null): string | null {
  if (salario === null) return null;
  if (!SALARIO.test(salario) || aCentavos(salario) <= 0) {
    throw new PuestoInvalido('El salario base es mayor que cero y lleva hasta 2 decimales.');
  }
  return conDecimales(salario, 2);
}

function exigirUnidadDelSalario({ tipoDePago, salarioBase, unidadDelSalario }: DatosDePuesto): void {
  if ((salarioBase === null) !== (unidadDelSalario === null)) {
    throw new PuestoInvalido('El salario y su unidad van juntos: escriba los dos o ninguno.');
  }
  if (salarioBase === null || unidadDelSalario === null) return;
  if (sinSalarioBase(tipoDePago)) throw new PuestoInvalido(SIN_SALARIO[tipoDePago]!);
  exigirOpcion(unidadDelSalario, UNIDADES_POR_TIPO[tipoDePago], 'Unidad del salario de este tipo de pago');
}

/** Las horas semanales con un decimal; solo la jornada parcial las lleva y las exige. */
function horasValidas({ jornada, horasSemanales }: DatosDePuesto): string | null {
  if ((jornada === 'parcial') !== (horasSemanales !== null)) {
    throw new PuestoInvalido('La jornada parcial lleva sus horas semanales, y las demás jornadas no.');
  }
  if (horasSemanales === null) return null;
  if (!HORAS.test(horasSemanales) || Number(horasSemanales) <= 0 || Number(horasSemanales) >= HORAS_MAXIMAS) {
    throw new PuestoInvalido(`Las horas semanales son más de 0 y menos de ${HORAS_MAXIMAS}.`);
  }
  return conDecimales(horasSemanales, 1);
}

function nombreValido(nombre: string): string {
  const limpio = textoAcotado(nombre, 'Nombre', 80);
  if (limpio === null) throw new PuestoInvalido('Escriba "Nombre".');
  return limpio;
}

/** Los datos revisados y limpios (textos recortados, números normalizados); los conceptos los revisa su propia regla. */
export function validarDatosDePuesto(datos: DatosDePuesto): DatosDePuesto {
  exigirOpciones(datos);
  exigirUnidadDelSalario(datos);
  return {
    ...datos,
    nombre: nombreValido(datos.nombre),
    descripcion: textoAcotado(datos.descripcion, 'Descripción', 300),
    salarioBase: salarioValido(datos.salarioBase),
    horasSemanales: horasValidas(datos),
  };
}
