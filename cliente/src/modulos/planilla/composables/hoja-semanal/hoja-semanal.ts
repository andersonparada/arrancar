import { aFechaIso } from '@/modulos/core/utilidades/periodos-de-reporte';

const NOMBRES = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];

const deIso = (fecha: string): Date => {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return new Date(anio!, mes! - 1, dia);
};

const sumarDias = (fecha: Date, dias: number): Date =>
  new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias);

/** Las siete columnas de la semana (de lunes a domingo) que contiene la fecha. */
export function diasDeLaSemana(fecha: string): { fecha: string; titulo: string }[] {
  const base = deIso(fecha);
  const lunes = sumarDias(base, -((base.getDay() + 6) % 7));
  return NOMBRES.map((nombre, i) => {
    const dia = sumarDias(lunes, i);
    return { fecha: aFechaIso(dia), titulo: `${nombre} ${dia.getDate()}` };
  });
}

export interface DiaDeLaHoja {
  fecha: string;
  titulo: string;
  /** Lo que se lee bajo el día cuando es asueto. */
  marca?: string;
}

/** Los días de la semana con su asueto señalado, sea el día entero o desde el mediodía. */
export function conAsuetos(
  dias: DiaDeLaHoja[],
  asuetos: readonly { fecha: string; nombre: string; medioDia: boolean }[],
): DiaDeLaHoja[] {
  return dias.map((dia) => {
    const asueto = asuetos.find(({ fecha }) => fecha === dia.fecha);
    if (!asueto) return dia;
    const cuando = asueto.medioDia ? 'Asueto desde el mediodía' : 'Asueto';
    return { ...dia, marca: `${cuando}: ${asueto.nombre}` };
  });
}

/** Renglones en blanco para quien llegue y no esté en la lista. */
export const RENGLONES_EN_BLANCO = 5;

export const CLAVE_DE_LA_HOJA =
  'V vino · M medio día · H unas horas (cuántas) · F faltó · P permiso · N no le tocaba (descanso, o eventual que no se llamó)';

/** Cómo anotar, junto a la marca, quién hizo cada labor y cuánto: es lo que después se paga por persona. */
export const EJEMPLO_DE_LA_HOJA =
  'Junto a la letra, el número de la labor y cuánto hizo: «V 2-45» es vino, labor 2, hizo 45. Con dos labores en el día: «V 2-45 / 3-1».';

/** Renglones numerados para las labores de la semana. */
export const RENGLONES_DE_LABORES = 10;

/** La hoja se imprime acostada para que quepa lo que se anota en cada día. */
export const PAPEL_DE_LA_HOJA = '@page { size: letter landscape; margin: 10mm }';
