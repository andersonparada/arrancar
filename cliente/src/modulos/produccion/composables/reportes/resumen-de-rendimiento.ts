/** El vistazo del rendimiento: qué lotes rindieron menos. El juicio (`semaforo`) lo da el servidor; aquí se dice. */
import { formatearCantidad, formatearFecha } from '@/modulos/core/utilidades/formato';
import type { FilaDeReporte } from '../../servicios/reportes.api';

export type Tono = 'rojo' | 'trigo' | 'campo' | 'tierra';

const TONOS: Record<string, Tono> = { menos: 'rojo', perdido: 'rojo', un_poco_menos: 'trigo' };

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

export const tituloDeFila = ({ lote, fecha }: FilaDeReporte): string =>
  `Lote ${lote} del ${formatearFecha(String(fecha))}`;

export interface AlertaDeLote {
  ordenId: string;
  titulo: string;
  receta: string;
  texto: string;
}

export interface ResumenDeRendimiento {
  tono: 'rojo' | 'campo' | 'tierra';
  titular: string;
  aclaraciones: string[];
  alertas: AlertaDeLote[];
}

const alertaDe = (fila: FilaDeReporte): AlertaDeLote => ({
  ordenId: String(fila.ordenId),
  titulo: tituloDeFila(fila),
  receta: String(fila.receta),
  texto: [rindioDe(fila), normalDe(fila)].filter(Boolean).join('. '),
});

const lotes = (cuantos: number, uno: string, varios: string): string[] =>
  cuantos ? [`${cuantos} ${cuantos === 1 ? uno : varios}`] : [];

function titularDe(alertas: number, comparados: number, total: number): Pick<ResumenDeRendimiento, 'tono' | 'titular'> {
  if (alertas) {
    const verbo = alertas === 1 ? 'rindió' : 'rindieron';
    const cuales = total === 1 ? 'El lote rindió' : `${alertas} de ${total} lotes ${verbo}`;
    return { tono: 'rojo', titular: `${cuales} menos de lo normal` };
  }
  if (comparados) return { tono: 'campo', titular: 'Ningún lote rindió menos de lo normal' };
  return { tono: 'tierra', titular: 'No hay con qué comparar: anote en la receta cuánto sale normalmente' };
}

export function resumenDeRendimiento(filas: FilaDeReporte[]): ResumenDeRendimiento {
  const alertas = filas.filter(esAlerta);
  const comparados = filas.filter((fila) => !!fila.semaforo);
  const titular = titularDe(alertas.length, comparados.length, filas.length);
  const pocos = comparados.filter((fila) => fila.semaforo === 'un_poco_menos').length;
  const sin = titular.tono === 'tierra' ? 0 : filas.length - comparados.length;
  return {
    ...titular,
    aclaraciones: [
      ...lotes(pocos, 'lote rindió un poco menos', 'lotes rindieron un poco menos').map(
        (texto) => `${texto}, dentro de lo que su empresa acepta sin preguntar.`,
      ),
      ...lotes(sin, 'lote no se puede comparar', 'lotes no se pueden comparar').map(
        (texto) => `${texto}: su receta no dice cuánto sale normalmente.`,
      ),
    ],
    alertas: alertas.map(alertaDe),
  };
}
