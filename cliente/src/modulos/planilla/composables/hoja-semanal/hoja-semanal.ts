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

/** Renglones en blanco para quien llegue y no esté en la lista. */
export const RENGLONES_EN_BLANCO = 5;

export const CLAVE_DE_LA_HOJA = 'V vino · M medio día · H unas horas (cuántas) · F faltó · P permiso · N no le tocaba';
