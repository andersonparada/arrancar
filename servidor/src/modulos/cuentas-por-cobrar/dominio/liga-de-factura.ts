/** Qué ventas anotadas sin factura puede cubrir juntas una factura (VCJ-9, D1). */
import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import type { MotivoParaNoLigar } from '../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';

export class VentaNoSePuedeLigar extends ReglaDeNegocioInfringida {
  readonly codigo = 'venta_no_se_puede_ligar';
}

const POR_QUE: Record<MotivoParaNoLigar, string> = {
  con_devolucion: 'tiene una devolución',
  con_castigo: 'tiene una cuenta castigada',
  antes_de_la_inscripcion: 'se hizo antes de que la empresa se inscribiera',
  entrega_posterior: 'se entregó después de la fecha de la factura',
  ya_ligada: 'ya está ligada a otra factura',
  no_disponible: 'está anulada, sin entregar o ya lleva factura',
  otra_caja: 'pregunte a quien lleva esa caja',
};

export interface VentaQueSeLiga {
  numero: string;
  fecha: string;
  cajaId: string;
  clienteId: string | null;
  cargoId: string | null;
  motivo: MotivoParaNoLigar | null;
  /** De una caja que el usuario no ve: el rechazo no dice por qué. */
  oculta?: boolean;
}

const noSePuede = ({ numero, oculta }: VentaQueSeLiga, porque: string) =>
  new VentaNoSePuedeLigar(
    oculta
      ? `La venta n.º ${numero} no se puede ligar; pregunte a quien lleva esa caja.`
      : `La venta n.º ${numero} ${porque}`,
  );

const exigirCadaUna = (ventas: readonly VentaQueSeLiga[], factura: { clienteId: string | null; fecha: string }) => {
  for (const venta of ventas) {
    const motivo = venta.motivo ?? (venta.fecha > factura.fecha ? 'entrega_posterior' : null);
    if (motivo) throw noSePuede(venta, `no se puede ligar: ${POR_QUE[motivo]}.`);
    if (venta.clienteId !== null && venta.clienteId !== factura.clienteId) {
      throw noSePuede(venta, 'es de otro cliente.');
    }
  }
};

/** Varias juntas: de una sola caja, del cliente de la factura y todas fiadas o todas de contado. */
const exigirElGrupo = (ventas: readonly VentaQueSeLiga[]) => {
  if (ventas.length === 1) return;
  if (ventas.some((venta) => venta.clienteId === null)) {
    throw new VentaNoSePuedeLigar('Sin cliente solo se puede ligar una venta por factura.');
  }
  if (new Set(ventas.map((venta) => venta.cajaId)).size > 1) {
    throw new VentaNoSePuedeLigar('Las ventas son de cajas distintas: ligue las de una sola caja.');
  }
  if (new Set(ventas.map((venta) => venta.cargoId === null)).size > 1) {
    throw new VentaNoSePuedeLigar('Hay ventas de contado y fiadas: una factura cubre solo unas u otras.');
  }
};

/** @throws VentaNoSePuedeLigar */
export function exigirVentasLigables(
  ventas: readonly VentaQueSeLiga[],
  factura: { clienteId: string | null; fecha: string },
): void {
  exigirCadaUna(ventas, factura);
  exigirElGrupo(ventas);
}
