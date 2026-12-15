import { TOPE_DE_NOVEDADES_POR_LOTE, type DatosDeNovedad, type Novedad } from '../../servicios/novedades.api';
import {
  novedadesDeUnaPersona,
  SIN_EXTRAS,
  type ConceptosDeCaptura,
  type ExtrasDelDia,
  type Marca,
} from './novedades-de-captura';

/** Con qué se marca una celda de la grilla; `borrar` quita la marca. */
export type Pincel = Marca | 'borrar';

/** Las marcas puestas en la grilla, por celda (`trabajador|fecha`). */
export type Celdas = Record<string, Marca>;

const MAXIMO_DE_DIAS = 62;

export const claveDeCelda = (trabajadorId: string, fecha: string): string => `${trabajadorId}|${fecha}`;

/** Las fechas del período, de la primera a la última (hasta 62, para no armar una grilla imposible). */
export function diasDelPeriodo(desde: string, hasta: string): string[] {
  const dias: string[] = [];
  const cursor = new Date(`${desde}T00:00:00Z`);
  const fin = new Date(`${hasta}T00:00:00Z`);
  while (cursor <= fin && dias.length < MAXIMO_DE_DIAS) {
    dias.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return dias;
}

/** El número del día y la letra de su día de la semana, para el encabezado de la columna. */
export function encabezadoDeDia(fecha: string): { numero: string; letra: string } {
  const dia = new Date(`${fecha}T00:00:00Z`);
  return { numero: String(dia.getUTCDate()), letra: 'DLMMJVS'[dia.getUTCDay()] ?? '' };
}

/** Marca o borra una celda y devuelve las celdas nuevas; marcar de nuevo con el mismo pincel la borra. */
export function aplicarPincel(celdas: Celdas, clave: string, pincel: Pincel): Celdas {
  const resto = { ...celdas };
  delete resto[clave];
  if (pincel === 'borrar' || celdas[clave] === pincel) return resto;
  return { ...resto, [clave]: pincel };
}

/** Lo ya registrado (novedades vigentes de día o ausencia) por celda: no se toca desde la grilla. */
export function celdasYaRegistradas(novedades: Novedad[]): Celdas {
  const celdas: Celdas = {};
  for (const novedad of novedades) {
    if (novedad.estado !== 'vigente') continue;
    const clave = claveDeCelda(novedad.trabajadorId, novedad.fecha);
    if (novedad.clase === 'ausencia') celdas[clave] = 'ausencia';
    else if (novedad.clase === 'dias')
      celdas[clave] = novedad.cantidad === '0.50' || novedad.cantidad === '0.5' ? 'medio' : 'dia';
  }
  return celdas;
}

/** Lo que se escribe aparte del día, por persona, y la fecha a la que se asigna. */
export interface ExtrasDeLaGrilla {
  fecha: string;
  porPersona: Record<string, ExtrasDelDia>;
}

/** Las novedades de lo nuevo: cada celda marcada y las horas extra y unidades de cada persona (en la fecha elegida). */
export function novedadesDeLaGrilla(
  captura: { celdas: Celdas; extras: ExtrasDeLaGrilla },
  conceptos: ConceptosDeCaptura,
): DatosDeNovedad[] {
  const deCeldas = Object.entries(captura.celdas).flatMap(([clave, marca]) => {
    const [trabajadorId = '', fecha = ''] = clave.split('|');
    return novedadesDeUnaPersona({ trabajadorId, fecha, marca, extras: SIN_EXTRAS }, conceptos);
  });
  const deExtras = Object.entries(captura.extras.porPersona).flatMap(([trabajadorId, extras]) =>
    novedadesDeUnaPersona({ trabajadorId, fecha: captura.extras.fecha, marca: null, extras }, conceptos),
  );
  return [...deCeldas, ...deExtras];
}

/** Cuánto sobra por encima del máximo por envío (0 si cabe). */
export const novedadesDeMas = (cuantas: number): number => Math.max(0, cuantas - TOPE_DE_NOVEDADES_POR_LOTE);

/** Cuántas marcas hay por persona, para el resumen al pie de cada fila. */
export function resumenDeLaFila(celdas: Celdas, trabajadorId: string): { dias: number; faltas: number } {
  let dias = 0;
  let faltas = 0;
  for (const [clave, marca] of Object.entries(celdas)) {
    if (!clave.startsWith(`${trabajadorId}|`)) continue;
    if (marca === 'ausencia') faltas += 1;
    else dias += marca === 'dia' ? 1 : 0.5;
  }
  return { dias, faltas };
}
