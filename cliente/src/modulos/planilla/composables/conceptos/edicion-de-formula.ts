import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { PruebaDeFormulaSolicitada, UsosDeFormula } from '../../servicios/conceptos.api';
import { PARAMETROS_DE_FORMULA, VARIABLES_DE_FORMULA } from './vocabulario-de-formula';

/** Un dato de ejemplo que la fórmula pide para poder probarse. */
export interface CampoDePrueba {
  tipo: 'variable' | 'parametro' | 'concepto';
  /** Cómo lo nombra el servidor en `faltantes`: la variable, `param.<clave>` o el código del concepto. */
  nombre: string;
  /** Lo que se escribe en la solicitud: la variable, la clave sin `param.` o el código. */
  clave: string;
  etiqueta: string;
  ayuda: string;
}

/** Los datos de ejemplo escritos, por el nombre de cada campo; el texto vacío es «sin escribir». */
export type ValoresDePrueba = Record<string, string>;

/** Añade `fragmento` al final de la fórmula, separado por un espacio si hace falta. */
export function insertarEnFormula(texto: string, fragmento: string): string {
  const base = texto.trimEnd();
  if (base === '') return fragmento;
  const sinEspacio = base.endsWith('(');
  return sinEspacio ? `${base}${fragmento}` : `${base} ${fragmento}`;
}

const descripcionDe = (lista: { texto: string; descripcion: string }[], texto: string): string =>
  lista.find((elemento) => elemento.texto === texto)?.descripcion ?? '';

/** Los datos que la fórmula usa, en el orden en que los escribió, para pedirlos como datos de ejemplo. */
export function camposDePrueba(usos: UsosDeFormula): CampoDePrueba[] {
  const variables = usos.variables.map((clave) => ({
    tipo: 'variable' as const,
    nombre: clave,
    clave,
    etiqueta: clave,
    ayuda: descripcionDe(VARIABLES_DE_FORMULA, clave),
  }));
  const parametros = usos.parametros.map((clave) => ({
    tipo: 'parametro' as const,
    nombre: `param.${clave}`,
    clave,
    etiqueta: `param.${clave}`,
    ayuda: descripcionDe(PARAMETROS_DE_FORMULA, `param.${clave}`),
  }));
  const conceptos = usos.conceptos.map((clave) => ({
    tipo: 'concepto' as const,
    nombre: clave,
    clave,
    etiqueta: clave,
    ayuda: 'Monto de ejemplo de ese concepto, en quetzales',
  }));
  return [...variables, ...parametros, ...conceptos];
}

/** Los campos de ejemplo que se piden y siguen sin valor (o el servidor dice que faltan). */
export const camposSinValor = (campos: CampoDePrueba[], valores: ValoresDePrueba): string[] =>
  campos.filter((campo) => (valores[campo.nombre] ?? '').trim() === '').map((campo) => campo.nombre);

/** La solicitud al servidor: solo los datos escritos, sin espacios, repartidos por clase de dato. */
export function solicitudDePrueba(
  formulaTexto: string,
  campos: CampoDePrueba[],
  valores: ValoresDePrueba,
): PruebaDeFormulaSolicitada {
  const solicitud: PruebaDeFormulaSolicitada = { formulaTexto, variables: {}, parametros: {}, conceptos: {} };
  const destino = { variable: 'variables', parametro: 'parametros', concepto: 'conceptos' } as const;
  for (const campo of campos) {
    const valor = sinMiles((valores[campo.nombre] ?? '').trim());
    if (valor !== '') solicitud[destino[campo.tipo]][campo.clave] = valor;
  }
  return solicitud;
}

/** Los valores ya escritos que siguen valiendo después de cambiar la fórmula (los de datos que ya no se usan se sueltan). */
export function valoresVigentes(valores: ValoresDePrueba, campos: CampoDePrueba[]): ValoresDePrueba {
  const nombres = new Set(campos.map((campo) => campo.nombre));
  return Object.fromEntries(Object.entries(valores).filter(([nombre]) => nombres.has(nombre)));
}

const NUMERO_DE_EJEMPLO = /^-?\d+(\.\d{1,4})?$/;

/** Un dato de ejemplo mal escrito, para avisarlo antes de mandarlo; vacío no es error (aún no se escribe). */
export function errorDeDatoDeEjemplo(valor: string): string | null {
  const texto = sinMiles(valor.trim());
  if (texto === '' || NUMERO_DE_EJEMPLO.test(texto)) return null;
  return 'Escriba un número con hasta 4 decimales, por ejemplo 3500.50.';
}

/** Lo que impide probar todavía (fórmula vacía o un dato de ejemplo mal escrito), o `null` si se puede probar. */
export function problemaAntesDeProbar(
  formulaTexto: string,
  campos: CampoDePrueba[],
  valores: ValoresDePrueba,
): string | null {
  if (formulaTexto.trim() === '') return 'Escriba la fórmula antes de probarla.';
  if (campos.some((campo) => errorDeDatoDeEjemplo(valores[campo.nombre] ?? '') !== null)) {
    return 'Revise los datos de ejemplo: cada uno es un número con hasta 4 decimales.';
  }
  return null;
}
