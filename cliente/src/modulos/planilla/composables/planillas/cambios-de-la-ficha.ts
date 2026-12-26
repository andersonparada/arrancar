import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { CambioDeLaFicha, PapelDeInterviniente } from '../../servicios/planillas.api';

/** Qué hizo cada quien, dicho como lo entiende quien aprueba. */
export const TEXTOS_DE_PAPEL: Record<PapelDeInterviniente, string> = {
  novedad: 'Registró novedades',
  ajuste: 'Ajustó una línea',
  calculo: 'Calculó la planilla',
  trabajadores: 'Cambió los datos de la persona',
  alta_de_trabajador: 'Dio de alta a la persona',
  cambio_de_cuenta: 'Cambió la cuenta bancaria',
  cambio_de_salario: 'Cambió el salario',
  novedad_de_monto: 'Registró un monto único',
  reparto_de_cuadrilla: 'Repartió la jornada de una cuadrilla',
  dia_de_cuadrilla: 'Anotó el día de una cuadrilla',
  precio_de_labor: 'Puso el precio de una labor',
};

/** Los cambios de más peso al aprobar: cuentas y salarios, que mueven dinero. */
const PAPELES_DE_DINERO: PapelDeInterviniente[] = [
  'cambio_de_cuenta',
  'cambio_de_salario',
  'novedad_de_monto',
  'ajuste',
];

export const esCambioDeDinero = (cambio: CambioDeLaFicha): boolean => PAPELES_DE_DINERO.includes(cambio.papel);

/** Primero los cambios que mueven dinero; dentro de cada grupo, los más recientes. */
export function ordenarCambios(cambios: CambioDeLaFicha[]): CambioDeLaFicha[] {
  return [...cambios].sort(
    (a, b) => Number(esCambioDeDinero(b)) - Number(esCambioDeDinero(a)) || b.en.localeCompare(a.en),
  );
}

/** La cuadrilla a la que conviene proponer un horario fijo: hubo jornada corta y nadie lo ha fijado. */
export const cuadrillaSinHorario = ({ dia }: CambioDeLaFicha): string | null =>
  dia?.jornadaNormal && dia.sinHorarioFijo ? (dia.cuadrillaId ?? null) : null;

/** Lo que quien aprueba conviene que vea de un día corto. */
function delSabado({ jornadaNormal, todosPidieronSalir }: NonNullable<CambioDeLaFicha['dia']>): string {
  if (todosPidieronSalir) return '. Sábado: todos pidieron salir antes; si se repite, quizá ya es costumbre';
  return jornadaNormal ? `. Jornada normal corta: ${jornadaNormal} persona(s)` : '';
}

/** A quién o a qué se refiere el cambio y qué se hizo; un reparto o un día dicen la fecha y cuántas personas. */
export function textoDelCambio(cambio: CambioDeLaFicha): { sujeto: string; accion: string } {
  const { reparto, dia, precio } = cambio;
  const accion = TEXTOS_DE_PAPEL[cambio.papel];
  if (dia) {
    const texto = `Anotó el día del ${formatearFecha(dia.fecha)}: ${dia.personas} persona(s)`;
    return { sujeto: dia.cuadrilla, accion: `${texto}${delSabado(dia)}` };
  }
  if (precio) return { sujeto: precio.labor, accion: `${accion} (pagada hasta el ${formatearFecha(precio.fecha)})` };
  if (!reparto) return { sujeto: cambio.nombreDelTrabajador, accion };
  const altas = reparto.altas ? `, ${reparto.altas} dada(s) de alta ese día` : '';
  return {
    sujeto: reparto.cuadrilla,
    accion: `Repartió la jornada del ${formatearFecha(reparto.fecha)}: ${reparto.personas} persona(s)${altas}`,
  };
}

/** La frase termina en un solo punto, también cuando la hora ya trae el suyo («12:36 a. m.»). */
export const fraseDeLaUltimaAprobada = (cuando: string): string => `Aprobada el ${cuando.replace(/\.$/, '')}.`;

/** Lo que dice la lista plegada: cuántos cambios hay y cuántos de ellos mueven dinero. */
export function textoParaVerLosCambios(cambios: CambioDeLaFicha[]): string {
  const base = cambios.length === 1 ? 'Ver el cambio' : `Ver los ${cambios.length} cambios`;
  const deDinero = cambios.filter(esCambioDeDinero).length;
  return deDinero === 0 ? base : `${base} (${deDinero} ${deDinero === 1 ? 'mueve' : 'mueven'} dinero)`;
}
