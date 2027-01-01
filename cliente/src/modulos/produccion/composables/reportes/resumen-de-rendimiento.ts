/** El vistazo del rendimiento: qué lotes rindieron menos. El juicio (`semaforo`) lo da el servidor; aquí se dice. */
import { formatearCantidad, formatearFecha } from '@/modulos/core/utilidades/formato';
import type { FilaDeReporte } from '../../servicios/reportes.api';

export type Tono = 'rojo' | 'trigo' | 'campo' | 'tierra';

/** Rendir mucho más no es buena noticia hasta revisarlo: va de aviso, ni verde ni rojo. */
const TONOS: Record<string, Tono> = { menos: 'rojo', perdido: 'rojo', un_poco_menos: 'trigo', mucho_mas: 'trigo' };
export const AVISO_DE_MAS = 'Revise que lo que entró y lo que salió esté bien medido y anotado.';

export const tonoDe = ({ semaforo }: FilaDeReporte): Tono =>
  semaforo ? (TONOS[String(semaforo)] ?? 'campo') : 'tierra';

export const esAlerta = (fila: FilaDeReporte): boolean => tonoDe(fila) === 'rojo';

const cifra = (celda: FilaDeReporte[string] | undefined): string => formatearCantidad(String(celda));

const enPeso = ({ medida }: FilaDeReporte): boolean => medida === '% aprovechado';

/** «94.8 % aprovechado» o «3.51 litros por libra de queso»; lo que no se pudo medir se dice. */
export function rindioDe(fila: FilaDeReporte): string {
  if (fila.semaforo === 'perdido') return 'Se perdió todo';
  if (fila.real === null || fila.real === undefined) return 'No se pudo calcular cuánto rindió';
  return enPeso(fila) ? `${cifra(fila.real)} % aprovechado` : `${cifra(fila.real)} ${fila.medida}`;
}

export function normalDe(fila: FilaDeReporte): string | null {
  if (fila.normal === null || fila.normal === undefined) return null;
  return enPeso(fila) ? `Lo normal: ${cifra(fila.normal)} %` : `Lo normal: ${cifra(fila.normal)}`;
}

/** «Usó 0.50 litros más por libra»; nulo si no hay diferencia que decir. */
export function diferenciaDe({ diferencia }: FilaDeReporte): string | null {
  const texto = typeof diferencia === 'string' && diferencia !== 'sin diferencia' ? diferencia : '';
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : null;
}

export const avisoDe = ({ semaforo }: FilaDeReporte): string | null => (semaforo === 'mucho_mas' ? AVISO_DE_MAS : null);

export const tituloDeFila = ({ lote, fecha }: FilaDeReporte): string =>
  `Lote ${lote} del ${formatearFecha(String(fecha))}`;

export interface AlertaDeLote {
  ordenId: string;
  titulo: string;
  receta: string;
  texto: string;
}

export interface ResumenDeRendimiento {
  tono: Tono;
  titular: string;
  aclaraciones: string[];
  alertas: AlertaDeLote[];
  /** Los que rindieron tanto de más que conviene revisarlos. */
  revisar: AlertaDeLote[];
}

const alertaDe = (fila: FilaDeReporte): AlertaDeLote => ({
  ordenId: String(fila.ordenId),
  titulo: tituloDeFila(fila),
  receta: String(fila.receta),
  texto: [rindioDe(fila), normalDe(fila), diferenciaDe(fila)].filter(Boolean).join('. '),
});

const lotes = (cuantos: number, uno: string, varios: string): string[] =>
  cuantos ? [`${cuantos} ${cuantos === 1 ? uno : varios}`] : [];

const SIN_COMPARAR = 'lote no se puede comparar';
const SIN_COMPARAR_VARIOS = 'lotes no se pueden comparar';

/** Por qué no se juzga un lote: solo si la receta no lo dice hay que ir a anotarlo en ella. */
const MOTIVOS: Record<string, [string, string]> = {
  sin_normal: ['su receta no dice cuánto sale normalmente', 'su receta no dice cuánto sale normalmente'],
  otra_medida: ['se midió de otra forma que su receta', 'se midieron de otra forma que su receta'],
  sin_conversion: [
    'a un artículo le falta la conversión de unidad (vea las notas)',
    'a un artículo le falta la conversión de unidad (vea las notas)',
  ],
  sin_principal: ['no salió el producto principal con que se mide', 'no salió el producto principal con que se mide'],
};

const motivoDe = ({ sinJuicio }: FilaDeReporte): string => String(sinJuicio ?? 'sin_normal');

function aclaracionesSinComparar(filas: FilaDeReporte[]): string[] {
  return Object.entries(MOTIVOS).flatMap(([motivo, [uno, varios]]) => {
    const cuantos = filas.filter((fila) => motivoDe(fila) === motivo).length;
    return lotes(cuantos, `${SIN_COMPARAR}: ${uno}.`, `${SIN_COMPARAR_VARIOS}: ${varios}.`);
  });
}

/** Cuántos rindieron menos, sobre los que se pueden comparar y no sobre todos. */
function titularDeAlertas(alertas: number, comparados: number, total: number): string {
  if (total === 1) return 'El lote rindió menos de lo normal';
  if (comparados === 1) return 'El único lote que se puede comparar rindió menos de lo normal';
  const verbo = alertas === 1 ? 'rindió' : 'rindieron';
  return `${alertas} de ${comparados} lotes que se pueden comparar ${verbo} menos de lo normal`;
}

function titularSinAlertas(filas: FilaDeReporte[], comparados: number): string {
  if (comparados) return 'Ningún lote rindió menos de lo normal';
  if (filas.every((fila) => motivoDe(fila) === 'sin_normal')) {
    return 'No hay con qué comparar: anote en la receta cuánto sale normalmente';
  }
  return 'Ningún lote se puede comparar con lo normal';
}

function tonoDelResumen(alertas: number, revisar: number, comparados: number): Tono {
  if (alertas) return 'rojo';
  if (revisar) return 'trigo';
  return comparados ? 'campo' : 'tierra';
}

function aclaracionesDe(filas: FilaDeReporte[], titular: string): string[] {
  const pocos = filas.filter((fila) => fila.semaforo === 'un_poco_menos').length;
  const sin = titular.startsWith('No hay con qué') ? [] : filas.filter((fila) => !fila.semaforo);
  const dentro = lotes(pocos, 'lote rindió un poco menos', 'lotes rindieron un poco menos');
  return [
    ...dentro.map((texto) => `${texto}, dentro de lo que se acepta sin preguntar.`),
    ...aclaracionesSinComparar(sin),
  ];
}

export function resumenDeRendimiento(filas: FilaDeReporte[]): ResumenDeRendimiento {
  const alertas = filas.filter(esAlerta);
  const revisar = filas.filter((fila) => fila.semaforo === 'mucho_mas');
  const comparados = filas.filter((fila) => !!fila.semaforo).length;
  const titular = alertas.length
    ? titularDeAlertas(alertas.length, comparados, filas.length)
    : titularSinAlertas(filas, comparados);
  return {
    tono: tonoDelResumen(alertas.length, revisar.length, comparados),
    titular,
    aclaraciones: aclaracionesDe(filas, titular),
    alertas: alertas.map(alertaDe),
    revisar: revisar.map(alertaDe),
  };
}
