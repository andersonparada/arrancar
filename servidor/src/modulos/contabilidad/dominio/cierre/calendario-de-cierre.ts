import { MES_DE_CIERRE, periodoDeFecha, type ClaveDePeriodo, type EstadoDePeriodo } from '../periodo.js';
import { PeriodoAnteriorAlInicio } from './errores-de-cierre.js';

const dosCifras = (numero: number) => String(numero).padStart(2, '0');

/** Los meses que un período de 1 a 12 adelanta: el 13 cuenta como diciembre. */
const mesDelCalendario = (mes: number) => Math.min(mes, 12);

/** El número de mes corrido desde el año cero: sirve para contar cuántos meses hay entre dos fechas. */
const indiceDeMes = (ejercicio: number, mes: number) => ejercicio * 12 + mesDelCalendario(mes);

/** Cuántos meses calendario siguientes tiene la empresa para asentar en libros habilitados (C. Trib. art. 94 num. 4). */
export const MESES_PARA_ASENTAR = 2;

export const etiquetaDeClave = ({ ejercicio, mes }: ClaveDePeriodo): string => `${ejercicio}-${dosCifras(mes)}`;

const NOMBRES_DE_MES = [
  ...['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio'],
  ...['julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
];

const enumerar = (partes: string[]): string =>
  partes.length < 2 ? partes.join('') : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;

/** Los meses como se dicen: «noviembre y diciembre de 2026; enero de 2027». El 13 cuenta como diciembre. */
export function mesesEnPalabras(claves: readonly ClaveDePeriodo[]): string {
  const anios = [...new Set(claves.map(({ ejercicio }) => ejercicio))];
  return anios
    .map((anio) => {
      const meses = claves.filter(({ ejercicio }) => ejercicio === anio);
      return `${enumerar(meses.map(({ mes }) => NOMBRES_DE_MES[mesDelCalendario(mes) - 1]!))} de ${anio}`;
    })
    .join('; ');
}

/** Desde y hasta (`AAAA-MM-DD`) del período; el 13 es el 31 de diciembre. */
export function fechasDeClave({ ejercicio, mes }: ClaveDePeriodo): { desde: string; hasta: string } {
  const periodo =
    mes === MES_DE_CIERRE
      ? periodoDeFecha(`${ejercicio}-12-31`, true)
      : periodoDeFecha(`${ejercicio}-${dosCifras(mes)}-01`, false);
  return { desde: periodo.desde, hasta: periodo.hasta };
}

/** El mes en que empieza la contabilidad (`AAAA-MM-DD`). */
const mesDeInicio = (fechaDeInicio: string) => ({
  ejercicio: Number(fechaDeInicio.slice(0, 4)),
  mes: Number(fechaDeInicio.slice(5, 7)),
});

/**
 * Los meses del ejercicio que deben existir para cerrar `clave`: del primero de la contabilidad (o enero) hasta él.
 * Antes del inicio de la contabilidad no hay meses.
 * @throws PeriodoAnteriorAlInicio si el período termina antes del inicio.
 */
export function mesesHasta(clave: ClaveDePeriodo, fechaDeInicio: string): ClaveDePeriodo[] {
  const inicio = mesDeInicio(fechaDeInicio);
  if (indiceDeMes(clave.ejercicio, clave.mes) < indiceDeMes(inicio.ejercicio, inicio.mes))
    throw new PeriodoAnteriorAlInicio(etiquetaDeClave(clave), fechaDeInicio);
  const primero = inicio.ejercicio === clave.ejercicio ? inicio.mes : 1;
  return Array.from({ length: clave.mes - primero + 1 }, (_, i) => ({ ejercicio: clave.ejercicio, mes: primero + i }));
}

/**
 * El siguiente mes por cerrar: el del inicio de la contabilidad si no hay nada cerrado; después del último cerrado, el
 * mes que sigue (el período 13 no es un mes: se cierra aparte, al terminar el ejercicio).
 */
export function siguienteMesPorCerrar(datos: { ultimoCerrado: ClaveDePeriodo | null; fechaDeInicio: string }) {
  const { ultimoCerrado, fechaDeInicio } = datos;
  if (!ultimoCerrado) return mesDeInicio(fechaDeInicio);
  if (ultimoCerrado.mes >= 12) return { ejercicio: ultimoCerrado.ejercicio + 1, mes: 1 };
  return { ejercicio: ultimoCerrado.ejercicio, mes: ultimoCerrado.mes + 1 };
}

/**
 * El mes (1 a 12) más antiguo que sigue abierto habiendo ya cerrado uno posterior: enero se puede cerrar con diciembre
 * anterior abierto, y ese diciembre no puede quedar fuera de lo que se ofrece. `null` si no quedó ninguno atrás.
 */
export function mesPendienteAnterior(datos: {
  periodos: ReadonlyArray<ClaveDePeriodo & { estado: EstadoDePeriodo }>;
  ultimoCerrado: ClaveDePeriodo | null;
  fechaDeInicio: string;
}): ClaveDePeriodo | null {
  const { periodos, ultimoCerrado, fechaDeInicio } = datos;
  if (!ultimoCerrado) return null;
  const cerrados = new Set(periodos.filter(({ estado }) => estado !== 'abierto').map(etiquetaDeClave));
  const pendiente = mesesDesde(mesDeInicio(fechaDeInicio), ultimoCerrado).find(
    (clave) => !cerrados.has(etiquetaDeClave(clave)),
  );
  return pendiente ?? null;
}

/**
 * Los meses abiertos que terminaron hace más de dos meses calendario (C. Trib. art. 94 num. 4: las operaciones se
 * asientan dentro de los dos meses calendario siguientes). `hoy` es `AAAA-MM-DD`.
 */
export function mesesAtrasados(abiertos: readonly ClaveDePeriodo[], hoy: string): ClaveDePeriodo[] {
  const actual = indiceDeMes(Number(hoy.slice(0, 4)), Number(hoy.slice(5, 7)));
  return abiertos
    .filter(({ mes }) => mes !== MES_DE_CIERRE)
    .filter(({ ejercicio, mes }) => actual - indiceDeMes(ejercicio, mes) > MESES_PARA_ASENTAR);
}

/** Todos los meses (1 a 12) desde el inicio de la contabilidad hasta el mes de `hoy`. */
export function mesesDesdeElInicio(datos: { fechaDeInicio: string; hoy: string }): ClaveDePeriodo[] {
  return mesesDesde(mesDeInicio(datos.fechaDeInicio), mesDeInicio(datos.hoy));
}

/** Todos los meses (1 a 12) de uno a otro, los dos incluidos; el 13 cuenta como diciembre. */
function mesesDesde(inicio: ClaveDePeriodo, fin: ClaveDePeriodo): ClaveDePeriodo[] {
  const total = indiceDeMes(fin.ejercicio, fin.mes) - indiceDeMes(inicio.ejercicio, inicio.mes) + 1;
  return Array.from({ length: Math.max(total, 0) }, (_, i) => {
    const corrido = indiceDeMes(inicio.ejercicio, inicio.mes) + i - 1;
    return { ejercicio: Math.floor(corrido / 12), mes: (corrido % 12) + 1 };
  });
}
