import type { PantallaDelDia } from '../../servicios/dias-de-cuadrilla.tipos';

/** El último día ya anotado antes de la fecha, entre los de la semana que trae la pantalla. */
export const diaAnteriorAnotado = ({ semana, fecha }: PantallaDelDia): string | null =>
  semana
    .filter((d) => d.diaId && d.fecha < fecha)
    .map((d) => d.fecha)
    .sort()
    .at(-1) ?? null;

/** Quienes vienen marcados al abrir. */
export const propuestos = ({ personas }: PantallaDelDia): Set<string> =>
  new Set(personas.filter((p) => p.presente && p.yaAnotado < 1).map((p) => p.trabajadorId));

/** El día que sigue, si ya llegó: nunca se ofrece anotar el futuro. */
export function siguienteDia(fecha: string, hoy: string): string | null {
  const siguiente = new Date(Date.parse(fecha) + 86_400_000).toISOString().slice(0, 10);
  return siguiente <= hoy ? siguiente : null;
}

export interface DiaDeLaTira {
  fecha: string;
  letra: string;
  numero: number;
  estado: 'completo' | 'pendiente' | 'vacio';
  actual: boolean;
  /** Para quien usa lector de pantalla: «Martes 12, completo». */
  etiqueta: string;
}

const LETRAS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const ESTADOS = { completo: 'completo', pendiente: 'con pendientes', vacio: 'sin anotar' };

/** La semana que termina en la fecha abierta: lleno, a medias (tiene algo por completar o atender) o vacío. */
export function tiraDeLaSemana(
  { semana, fecha }: Pick<PantallaDelDia, 'semana' | 'fecha'>,
  conPendientes: ReadonlySet<string>,
): DiaDeLaTira[] {
  return semana.map((dia) => {
    const fechaEnUtc = new Date(`${dia.fecha}T00:00:00Z`);
    const estado = !dia.diaId ? 'vacio' : conPendientes.has(dia.diaId) ? 'pendiente' : 'completo';
    const numero = fechaEnUtc.getUTCDate();
    return {
      fecha: dia.fecha,
      letra: LETRAS[fechaEnUtc.getUTCDay()]!,
      numero,
      estado,
      actual: dia.fecha === fecha,
      etiqueta: `${DIAS[fechaEnUtc.getUTCDay()]} ${numero}, ${ESTADOS[estado]}`,
    };
  });
}
