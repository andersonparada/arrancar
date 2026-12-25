/** Una factura que se cobra completa en dinero teniendo una retención informada sin descontar. */
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { CargoParaCobrar, RetencionPorDescontar } from '../../servicios/tipos-de-cobros';
import type { EdicionDeCobro } from './edicion-de-cobro';
import { netoDelCargo, retenidoPorCargo, textoDelNeto } from './neto-de-retencion';
import { cargosPropuestos } from './retenciones-iniciales';

export interface RetencionSinMarcar {
  cargo: CargoParaCobrar;
  retencionId: string;
  montoCentavos: number;
  /** Lo que se escribió en dinero para esa factura. */
  cobradoCentavos: number;
}

/** El primer caso, en el orden de las facturas; `null` si no hay ninguno. */
export function retencionSinMarcar(
  edicion: EdicionDeCobro,
  disponibles: RetencionPorDescontar[],
  cargos: CargoParaCobrar[],
): RetencionSinMarcar | null {
  if (edicion.forma === 'solo_retenciones') return null;
  const retenidos = retenidoPorCargo(edicion, disponibles, cargos);
  const deSaldoInicial = cargosPropuestos(disponibles, cargos);
  const sueltas = disponibles.filter(({ id }) => !edicion.retencionesElegidas.includes(id));
  const deLaFactura = (cargo: CargoParaCobrar) =>
    sueltas.find(({ id, documentoId }) =>
      documentoId ? documentoId === cargo.documentoId : deSaldoInicial[id] === cargo.id,
    );
  for (const cargo of cargos) {
    const cobrado = cobradoEntero(edicion, cargo, retenidos[cargo.id]);
    const suelta = cobrado > 0 ? deLaFactura(cargo) : undefined;
    if (!suelta) continue;
    return { cargo, retencionId: suelta.id, montoCentavos: aCentavos(suelta.monto) ?? 0, cobradoCentavos: cobrado };
  }
  return null;
}

/** Lo escrito en dinero para la factura, si la cubre entera; cero si no. */
function cobradoEntero(edicion: EdicionDeCobro, cargo: CargoParaCobrar, retenidoCentavos = 0): number {
  const cobrado = aCentavos(edicion.aplicado[cargo.id] ?? '') ?? 0;
  return cobrado >= netoDelCargo(cargo, retenidoCentavos) ? cobrado : 0;
}

/** Marca la retención y baja el dinero de esa factura; el recibido escrito igual a lo aplicado se vuelve a calcular. */
export function marcarLaRetencion(
  edicion: EdicionDeCobro,
  { cargo, retencionId }: RetencionSinMarcar,
  { disponibles, cargos }: { disponibles: RetencionPorDescontar[]; cargos: CargoParaCobrar[] },
): void {
  const aplicadoAntes = Object.values(edicion.aplicado).reduce((suma, monto) => suma + (aCentavos(monto) ?? 0), 0);
  if (aCentavos(edicion.monto) === aplicadoAntes) edicion.monto = '';
  edicion.retencionesElegidas = [...edicion.retencionesElegidas, retencionId];
  const retenido = retenidoPorCargo(edicion, disponibles, cargos)[cargo.id];
  edicion.aplicado = { ...edicion.aplicado, [cargo.id]: textoDelNeto(cargo, retenido) };
  edicion.automaticos = [...new Set([...edicion.automaticos, cargo.id])];
}
