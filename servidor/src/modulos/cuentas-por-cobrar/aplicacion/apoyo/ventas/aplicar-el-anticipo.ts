import type { DependenciasDeCarteraDeVenta } from './dependencias-de-cartera-de-venta.js';

export interface AnticipoPorAplicar {
  ventaId: string;
  clienteId: string;
  cargoId: string;
  /** Lo que el cargo todavía debe. */
  faltaCentavos: number;
  /** El día con que se aplica. */
  fecha: string;
}

export interface AnticipoAplicado {
  cobroId: string;
  montoCentavos: number;
}

type Piezas = Pick<DependenciasDeCarteraDeVenta, 'ventas' | 'lecturas' | 'cobros'>;

/** Lo que de cada recibo de anticipo de la venta siga a favor del cliente, hasta cubrir lo que falta. */
export async function aplicarElAnticipo(
  { ventas, lecturas, cobros }: Piezas,
  { ventaId, clienteId, cargoId, faltaCentavos, fecha }: AnticipoPorAplicar,
): Promise<AnticipoAplicado[]> {
  const aplicados: AnticipoAplicado[] = [];
  let falta = faltaCentavos;
  for (const { cobroId, estado } of await ventas.cobrosDeLaVenta(ventaId)) {
    if (estado !== 'vigente' || falta === 0) continue;
    const aFavor = (await lecturas.buscar(cobroId))?.saldoAFavorCentavos ?? 0;
    const montoCentavos = Math.min(aFavor, falta);
    if (montoCentavos === 0) continue;
    await cobros.agregarAplicaciones({ id: cobroId, clienteId }, [{ cargoId, montoCentavos, fecha }]);
    aplicados.push({ cobroId, montoCentavos });
    falta -= montoCentavos;
  }
  return aplicados;
}
