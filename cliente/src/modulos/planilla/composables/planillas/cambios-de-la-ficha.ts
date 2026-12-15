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
