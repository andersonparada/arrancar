/** La factura de las ventas pequeñas del día del pequeño contribuyente (D1-i), vista desde el libro. */
import { deCentavosConMiles } from '../../core/compartido/dominio/centavos.js';
import type { LigaPreparada } from '../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import { primerDiaDelMes } from './fechas-del-libro.js';
import { exigirMesDelImpuesto, LigaNoValida, type MesPorRevisar } from './liga-con-ventas.js';
import type { TipoDeDocumento } from './tipos-de-documento.js';

export interface FacturaPorCubrirElDia {
  tipo: TipoDeDocumento;
  receptor: { tipoDeIdentificacion: string };
  fechaEmision: string;
  totalCentavos: number;
}

/** Solo una factura de pequeño contribuyente a consumidor final puede cubrir las ventas del día (art. 49). */
export const puedeSerLaDelDia = ({ tipo, receptor }: Pick<FacturaPorCubrirElDia, 'tipo' | 'receptor'>): boolean =>
  tipo === 'factura_pequeno_contribuyente' && receptor.tipoDeIdentificacion === 'cf';

/** La factura menos la suma de las ventas. */
export const diferenciaConLasVentas = (totalCentavos: number, { ventas }: LigaPreparada): number =>
  totalCentavos - ventas.reduce((suma, venta) => suma + venta.totalCentavos, 0);

function noCuadra(totalCentavos: number, diferencia: number): string {
  const ventas = deCentavosConMiles(totalCentavos - diferencia);
  const sobran = diferencia < 0 ? 'Sobran' : 'Faltan';
  return (
    `Las ventas suman Q${ventas} y la factura es de Q${deCentavosConMiles(totalCentavos)}. ` +
    `${sobran} Q${deCentavosConMiles(Math.abs(diferencia))}.`
  );
}

/**
 * Si hay ventas en cajas que no se ven, la diferencia podría ser de ellas: de más, hasta la fecha de la factura; de
 * menos, solo entre los días que cubre. @throws LigaNoValida
 */
function exigirVerLasCajas({ delDia }: LigaPreparada, diferencia: number): void {
  const { entreLasVentas = false, hastaLaFactura = false } = delDia!.deOtraCaja ?? {};
  if ((diferencia > 0 && hastaLaFactura) || (diferencia < 0 && entreLasVentas)) {
    throw new LigaNoValida('Hay ventas de cajas que usted no ve: pida que registre la factura alguien que las vea.');
  }
}

/**
 * Sin tolerancia: lo que no cuadre, por un centavo, se registra solo con su motivo. Devuelve los avisos.
 * @throws LigaNoValida
 */
export function revisarLaFacturaDelDia(factura: FacturaPorCubrirElDia, preparada: LigaPreparada): string[] {
  if (!puedeSerLaDelDia(factura)) {
    throw new LigaNoValida('La factura del día es la de pequeño contribuyente a consumidor final.');
  }
  const { motivo, hasta } = preparada.delDia!;
  const diferencia = diferenciaConLasVentas(factura.totalCentavos, preparada);
  if (diferencia !== 0 && !motivo) {
    throw new LigaNoValida(`${noCuadra(factura.totalCentavos, diferencia)} Para registrarla así, escriba el motivo.`);
  }
  exigirVerLasCajas(preparada, diferencia);
  const otroDia =
    factura.fechaEmision === hasta ? [] : ['La factura del día debe hacerse ese mismo día. Consulte a su contador.'];
  const conDiferencia =
    diferencia === 0
      ? []
      : [`${noCuadra(factura.totalCentavos, diferencia)} No se anotó ingreso ni deuda: lo ve su contador.`];
  return [...otroDia, ...conDiferencia];
}

/** El mes del día de las ventas, si es anterior al de la factura: también con servicios, porque están cobrados. */
export function mesDeLaFacturaDelDia({ delDia }: LigaPreparada, fechaEmision: string): string | null {
  const mes = primerDiaDelMes(delDia!.hasta);
  return mes < primerDiaDelMes(fechaEmision) ? mes : null;
}

/** Las reglas del mes como si todo fueran bienes: lo de la factura del día ya se cobró o se entregó. */
export function exigirMesDeLaFacturaDelDia(datos: Omit<MesPorRevisar, 'ligadas'>, preparada: LigaPreparada): void {
  const ventas = preparada.ventas.map((venta) => ({
    ...venta,
    lineas: venta.lineas.map((linea) => ({ ...linea, tipo: 'bien' })),
  }));
  exigirMesDelImpuesto({ ...datos, ligadas: { ventas, serviciosSinCobrar: false } });
}
