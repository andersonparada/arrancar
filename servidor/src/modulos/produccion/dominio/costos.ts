/** Cuántas veces sigue «Poner al día todo» la cadena (de la salsa al platillo por lote) antes de dejar lo que reste. */
export const RONDAS_DE_PUESTA_AL_DIA = 20;

export interface MontoConFecha {
  fecha: string;
  montoCentavos: number;
}

export const sumaDe = (diferencias: readonly MontoConFecha[]): number =>
  diferencias.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);

/** La del último cambio de costo, nunca antes de la entrada del lote (§10.4). Falta llevarla al primer día abierto. */
export const fechaDeLaActualizacion = (fechaDelLote: string, diferencias: readonly MontoConFecha[]): string =>
  diferencias.reduce((mayor, { fecha }) => (fecha > mayor ? fecha : mayor), fechaDelLote);

export const finDelMes = (periodo: string): string => {
  const [anio, mes] = periodo.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(anio, mes, 0)).toISOString().slice(0, 10);
};
