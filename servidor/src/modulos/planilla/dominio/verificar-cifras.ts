import { anioDe } from '../../core/calendario/dominio/fecha-iso.js';
import type {
  AsuetoLaboral,
  CircunscripcionDeDepartamento,
  EscalonDeSuspension,
  NuevaCifra,
  ParametroLegal,
  SalarioMinimo,
} from './cifras.js';
import { ParametroLegalInvalido, VigenciaInvalida } from './errores.js';
import { esClaveDeParametro } from './parametros-legales.js';
import { ACTIVIDADES_DE_SALARIO_MINIMO, CIRCUNSCRIPCIONES } from './salario-minimo.js';

const FORMATO_DE_NUMERO = /^\d{1,10}(\.\d{1,4})?$/;
const FORMATO_DE_MONTO = /^\d{1,12}(\.\d{1,2})?$/;
const FORMATO_DE_DEPARTAMENTO = /^\d{2}$/;

function verificarFecha(fecha: string): void {
  try {
    anioDe(fecha);
  } catch {
    throw new VigenciaInvalida(fecha);
  }
}

function verificarFuente(fuente: string): void {
  if (fuente.length < 1 || fuente.length > 300) {
    throw new ParametroLegalInvalido('La fuente (acuerdo, decreto o artículo) debe tener de 1 a 300 caracteres.');
  }
}

function esPositivo(texto: string): boolean {
  return /[1-9]/.test(texto);
}

function verificarVigencia(nueva: { vigenteDesde: string; fuente: string }): void {
  verificarFecha(nueva.vigenteDesde);
  verificarFuente(nueva.fuente);
}

/** @throws VigenciaInvalida | ParametroLegalInvalido */
export function verificarParametro(nuevo: NuevaCifra<ParametroLegal>): void {
  verificarVigencia(nuevo);
  if (!esClaveDeParametro(nuevo.clave)) throw new ParametroLegalInvalido(`«${nuevo.clave}» no es un parámetro legal.`);
  if (!FORMATO_DE_NUMERO.test(nuevo.valor)) {
    throw new ParametroLegalInvalido('El valor debe ser un número de cero en adelante con hasta 4 decimales.');
  }
}

/** @throws VigenciaInvalida | ParametroLegalInvalido */
export function verificarSalarioMinimo(nuevo: NuevaCifra<SalarioMinimo>): void {
  verificarVigencia(nuevo);
  if (!ACTIVIDADES_DE_SALARIO_MINIMO.includes(nuevo.actividad)) {
    throw new ParametroLegalInvalido(`«${nuevo.actividad}» no es una actividad con salario mínimo.`);
  }
  if (!CIRCUNSCRIPCIONES.includes(nuevo.circunscripcion)) {
    throw new ParametroLegalInvalido('La circunscripción es 1 o 2.');
  }
  const montos = [nuevo.diario, nuevo.mensual];
  if (!montos.every((monto) => FORMATO_DE_MONTO.test(monto) && esPositivo(monto))) {
    throw new ParametroLegalInvalido(
      'El salario mínimo diario y el mensual deben ser mayores que cero, con 2 decimales.',
    );
  }
}

/** @throws VigenciaInvalida | ParametroLegalInvalido */
export function verificarCircunscripcion(nueva: NuevaCifra<CircunscripcionDeDepartamento>): void {
  verificarVigencia(nueva);
  if (!FORMATO_DE_DEPARTAMENTO.test(nueva.departamentoCodigo)) {
    throw new ParametroLegalInvalido('El código del departamento tiene 2 dígitos.');
  }
  if (!CIRCUNSCRIPCIONES.includes(nueva.circunscripcion)) {
    throw new ParametroLegalInvalido('La circunscripción es 1 o 2.');
  }
}

/** @throws VigenciaInvalida | ParametroLegalInvalido */
export function verificarEscalon(nuevo: NuevaCifra<EscalonDeSuspension>): void {
  verificarVigencia(nuevo);
  if (!Number.isInteger(nuevo.antiguedadMinimaMeses) || nuevo.antiguedadMinimaMeses < 0) {
    throw new ParametroLegalInvalido('La antigüedad mínima es un número entero de meses, de cero en adelante.');
  }
  if (nuevo.comparacion !== 'mayor' && nuevo.comparacion !== 'mayor_o_igual') {
    throw new ParametroLegalInvalido('La comparación del escalón es «mayor» o «mayor_o_igual».');
  }
  verificarCoberturaDelEscalon(nuevo);
}

function verificarCoberturaDelEscalon(nuevo: NuevaCifra<EscalonDeSuspension>): void {
  if (!Number.isInteger(nuevo.mesesCubiertos) || nuevo.mesesCubiertos < 1) {
    throw new ParametroLegalInvalido('Los meses cubiertos son un número entero de 1 en adelante.');
  }
  if (!FORMATO_DE_NUMERO.test(nuevo.porcentaje) || !esPositivo(nuevo.porcentaje) || Number(nuevo.porcentaje) > 100) {
    throw new ParametroLegalInvalido('El porcentaje debe ser mayor que 0 y no pasar de 100.');
  }
}

/** @throws VigenciaInvalida | ParametroLegalInvalido */
export function verificarAsueto(nuevo: NuevaCifra<AsuetoLaboral>): void {
  verificarFecha(nuevo.fecha);
  verificarFuente(nuevo.fuente);
  if (nuevo.nombre.length < 1 || nuevo.nombre.length > 80) {
    throw new ParametroLegalInvalido('El nombre del asueto debe tener de 1 a 80 caracteres.');
  }
  if (nuevo.aplicaA !== 'todos' && nuevo.aplicaA !== 'madres') {
    throw new ParametroLegalInvalido('El asueto aplica a «todos» o a «madres».');
  }
}
