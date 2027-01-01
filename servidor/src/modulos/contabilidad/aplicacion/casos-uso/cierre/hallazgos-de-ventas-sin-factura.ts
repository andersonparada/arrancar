import type {
  VentasSinFacturaAlCorte,
  VentasSinFacturaEnContabilidad,
} from '../../../../core/contratos/contabilidad-ventas-sin-factura.contratos.js';
import { fechaEnPalabras } from '../../../../core/compartido/dominio/fecha-en-palabras.js';
import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';
import { montoEnTexto } from '../../../dominio/cierre/saldo-legible.js';

const REPORTE = '“Ventas pendientes de factura”';
const SIN_REPORTE = 'Revise los movimientos de la cuenta con su contador.';

export interface VentasSinFacturaDelCierre {
  hasta: string;
  contabilidad: VentasSinFacturaEnContabilidad;
  /** Nulo con Ventas y cobros apagado: no se nombra el reporte. */
  ventas: VentasSinFacturaAlCorte | null;
}

const aviso = (codigo: string, mensaje: string, monto: string): HallazgoDeCierre => ({
  codigo,
  nivel: 'aviso',
  mensaje: `${mensaje} Puede cerrar el mes.`,
  soloAlRevisar: ` ${monto}.`,
});

const CODIGO = 'ventas_sin_factura_al_cierre';

/** Sin poder contarlas (otras cajas o Ventas y cobros apagado), solo que la cuenta tiene saldo. */
function delSaldo({ hasta, ventas }: VentasSinFacturaDelCierre, saldo: number): HallazgoDeCierre[] {
  if (saldo <= 0) return [];
  const que = ventas ? `Revíselo en ${REPORTE}.` : SIN_REPORTE;
  const mensaje = `Hay IVA de ventas sin factura al ${fechaEnPalabras(hasta)}. Su IVA no se aplaza. ${que}`;
  return [aviso(CODIGO, mensaje, `Monto: ${montoEnTexto(saldo)}`)];
}

/** Las ventas que siguen sin factura. */
function delPendiente(datos: VentasSinFacturaDelCierre, saldo: number): HallazgoDeCierre[] {
  const { hasta, ventas } = datos;
  if (!ventas?.completo) return delSaldo(datos, saldo);
  const { cuantas, ivaCentavos, conLibro } = ventas;
  if (cuantas === 0) return [];
  const [sujeto, verbo] =
    cuantas === 1 ? ['1 venta entregada', 'no tenía'] : [`${cuantas} ventas entregadas`, 'no tenían'];
  const donde = conLibro ? 'cuánto falta en el Libro' : 'cuáles son';
  const mensaje =
    `${sujeto} hasta el ${fechaEnPalabras(hasta)} ${verbo} su factura registrada a esa fecha. Su IVA no se ` +
    `aplaza: revise en ${REPORTE} ${donde}.`;
  return [aviso(CODIGO, mensaje, `IVA de esas ventas: ${montoEnTexto(ivaCentavos)}`)];
}

function delSaldoAlReves(saldo: number): HallazgoDeCierre[] {
  if (saldo >= 0) return [];
  const mensaje =
    'El IVA de las ventas sin factura está al revés. Puede ser IVA que ya se pagó o una venta anterior al inicio. ' +
    'Revíselo con su contador.';
  return [aviso('iva_sin_factura_al_reves', mensaje, `Monto: ${montoEnTexto(-saldo)}`)];
}

function delCuadre({ ventas }: VentasSinFacturaDelCierre, saldo: number): HallazgoDeCierre[] {
  if (!ventas?.completo || ventas.ivaCentavos === saldo) return [];
  const mensaje =
    `El IVA de las ventas sin factura no coincide con Contabilidad. El reporte ${REPORTE} muestra de dónde ` + 'sale.';
  const diferencia = montoEnTexto(Math.abs(ventas.ivaCentavos - saldo));
  return [aviso('iva_sin_factura_no_coincide', mensaje, `Diferencia: ${diferencia}`)];
}

/** D3: lo que queda por documentar al terminar el mes. Solo avisa; nunca bloquea ni pide motivo. */
export function hallazgosDeVentasSinFactura(datos: VentasSinFacturaDelCierre): HallazgoDeCierre[] {
  const saldo = datos.contabilidad.movimientos
    .filter(({ fecha }) => fecha <= datos.hasta)
    .reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
  return [...delPendiente(datos, saldo), ...delSaldoAlReves(saldo), ...delCuadre(datos, saldo)];
}
