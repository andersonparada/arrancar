/** El aviso al pedir por encima del presupuesto (§9): solo se dice; no impide ni pide permiso. */
import type { RubroExcedido } from '../../core/contratos/presupuestos-pedido.contratos.js';
import { montoLegible } from '../../core/compartido/dominio/monto-legible.js';

const porCuanto = (centavos: number | null) => (centavos === null ? '' : ` por ${montoLegible(centavos / 100)}`);

export function avisoDeRubro({ rubro, porCentavos }: RubroExcedido, yaEnviada: boolean): string {
  if (yaEnviada) return `El presupuesto de «${rubro}» está pasado${porCuanto(porCentavos)}, contando lo pedido.`;
  return `Con esta orden, el presupuesto de «${rubro}» se pasa${porCuanto(porCentavos)}. Puede enviarla de todos modos.`;
}
