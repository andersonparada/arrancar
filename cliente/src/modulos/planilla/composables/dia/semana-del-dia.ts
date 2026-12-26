import type { PantallaDelDia } from '../../servicios/dias-de-cuadrilla.tipos';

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
  /** Ya pasó, se trabajaba y la cuadrilla no anotó nada. */
  falta: boolean;
  /** Para quien usa lector de pantalla: «Martes 12, completo». */
  etiqueta: string;
}

const LETRAS = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const ESTADOS = { completo: 'completo', pendiente: 'con pendientes', vacio: 'sin anotar' };

/** «miércoles 23». */
export function diaEnPalabras(fecha: string): string {
  const enUtc = new Date(`${fecha}T00:00:00Z`);
  return `${DIAS[enUtc.getUTCDay()]!.toLowerCase()} ${enUtc.getUTCDate()}`;
}

/** La semana que termina en la fecha abierta: lleno, a medias (tiene algo por completar o atender) o vacío. */
export function tiraDeLaSemana(
  { semana, fecha }: Pick<PantallaDelDia, 'semana' | 'fecha'>,
  conPendientes: ReadonlySet<string>,
  porAnotar: ReadonlySet<string> = new Set(),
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
      falta: porAnotar.has(dia.fecha),
      etiqueta: `${DIAS[fechaEnUtc.getUTCDay()]} ${numero}, ${ESTADOS[estado]}`,
    };
  });
}
