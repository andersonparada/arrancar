import { NOMBRES_DE_ESPECIE, type Especie } from '../especies';

/** Un número por especie (días o meses), como lo guardan las variables de Ganadería. */
export type TextosPorEspecie = Record<string, string>;

const nombreDe = (especie: string) => NOMBRES_DE_ESPECIE[especie as Especie] ?? especie;

const comoObjeto = (valor: unknown) => (valor && typeof valor === 'object' ? (valor as Record<string, unknown>) : {});

/** Las especies que se preguntan: las del valor de fábrica y las que ya tengan un dato, por nombre. */
export function especiesDeLaVariable(...valores: unknown[]): { especie: string; nombre: string }[] {
  const claves = new Set(valores.flatMap((valor) => Object.keys(comoObjeto(valor))));
  return [...claves]
    .map((especie) => ({ especie, nombre: nombreDe(especie) }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

/** Solo las especies que la empresa maneja; lo guardado de las demás se conserva. */
export const soloHabilitadas = <T extends { especie: string }>(
  filas: T[],
  habilitadas: readonly string[] | null,
): T[] => (habilitadas ? filas.filter((fila) => habilitadas.includes(fila.especie)) : filas);

export const textosPorEspecie = (valor: unknown): TextosPorEspecie =>
  Object.fromEntries(Object.entries(comoObjeto(valor)).map(([especie, numero]) => [especie, String(numero)]));

/** Qué número admite cada variable por especie: los topes de mortalidad aceptan 0 y, el porcentaje, decimales. */
export interface NumeroPorEspecie {
  patron: RegExp;
  falla: string;
  decimal: boolean;
}

const ENTERO_DESDE_UNO = { patron: /^[1-9]\d*$/, falla: 'Escriba números enteros mayores que cero.', decimal: false };

const POR_CLAVE: Record<string, NumeroPorEspecie> = {
  'ganaderia.lotes.mortalidad_sin_causa_porcentaje': {
    patron: /^(100|\d{1,2}(\.\d{1,2})?)$/,
    falla: 'Escriba porcentajes de 0 a 100, con punto y hasta dos decimales.',
    decimal: true,
  },
  'ganaderia.lotes.mortalidad_sin_causa_cabezas': {
    patron: /^\d{1,7}$/,
    falla: 'Escriba cabezas enteras, 0 o más.',
    decimal: false,
  },
};

export const numeroDeLaVariable = (clave: string): NumeroPorEspecie => POR_CLAVE[clave] ?? ENTERO_DESDE_UNO;

/** Lo que se guarda: la especie en blanco no va (toma el valor del catálogo); `null` si algún número no sirve. */
export function valoresPorEspecie(
  textos: TextosPorEspecie,
  numero: NumeroPorEspecie = ENTERO_DESDE_UNO,
): Record<string, number> | null {
  const llenos = Object.entries(textos).filter(([, texto]) => texto.trim() !== '');
  if (!llenos.every(([, texto]) => numero.patron.test(texto.trim()))) return null;
  return Object.fromEntries(llenos.map(([especie, texto]) => [especie, Number(texto)]));
}

export const formatoPorEspecie = (valor: unknown, habilitadas: readonly string[] | null = null): string =>
  soloHabilitadas(especiesDeLaVariable(valor), habilitadas)
    .map(({ especie, nombre }) => `${nombre}: ${String(comoObjeto(valor)[especie])}`)
    .join(' · ');
