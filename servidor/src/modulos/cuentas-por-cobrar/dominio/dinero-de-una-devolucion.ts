/** Primero baja lo que se debe de esa misma venta; solo el sobrante se entrega o queda a favor. */
export function repartirEntreDeudaYSobrante(totalCentavos: number, saldoDeLaVentaCentavos: number) {
  const aLaDeuda = Math.min(totalCentavos, Math.max(saldoDeLaVentaCentavos, 0));
  return { aLaDeuda, sobrante: totalCentavos - aLaDeuda };
}

export type DestinoDelSobrante = 'entregar' | 'a_favor';

export interface PosiblesDestinos {
  entregar: boolean;
  aFavor: boolean;
}

/** Sin sobrante no hay destino; con una sola salida posible, esa; con dos, se elige. */
export function destinoDelSobrante(
  sobrante: number,
  pedido: DestinoDelSobrante | null,
  posibles: PosiblesDestinos,
): DestinoDelSobrante | null | 'falta' | 'no_posible' {
  if (sobrante === 0) return null;
  const disponibles: DestinoDelSobrante[] = [
    ...(posibles.entregar ? (['entregar'] as const) : []),
    ...(posibles.aFavor ? (['a_favor'] as const) : []),
  ];
  if (pedido) return disponibles.includes(pedido) ? pedido : 'no_posible';
  return disponibles.length === 1 ? disponibles[0]! : disponibles.length ? 'falta' : 'no_posible';
}

export interface RevisionDeSegundaPersona {
  /** Lo devuelto de esa venta contando esta devolución (así no se evade en partes). */
  acumuladoCentavos: number;
  umbralCentavos: number;
  diasParaAceptar: number | null;
  fechaDeLaVenta: string;
  hoy: string;
  /** Se entrega por un medio distinto de los que se usaron para pagar. */
  otroMedio: boolean;
}

export function plazoVencido({ diasParaAceptar, fechaDeLaVenta, hoy }: RevisionDeSegundaPersona): boolean {
  if (diasParaAceptar === null) return false;
  const limite = new Date(`${fechaDeLaVenta}T00:00:00Z`);
  limite.setUTCDate(limite.getUTCDate() + diasParaAceptar);
  return hoy > limite.toISOString().slice(0, 10);
}

/** Con el umbral en cero siempre se pide; el plazo vencido no rechaza: pide a otra persona. */
export const pideSegundaPersona = (revision: RevisionDeSegundaPersona): boolean =>
  revision.acumuladoCentavos > revision.umbralCentavos || plazoVencido(revision) || revision.otroMedio;
