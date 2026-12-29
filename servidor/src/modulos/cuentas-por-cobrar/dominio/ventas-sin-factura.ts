/** Las ventas entregadas que al terminar su mes seguían sin factura (contador, C7). */
import {
  aCentavosDesdeMillonesimas,
  ivaDeLaLineaEnMillonesimas,
} from '../../core/compartido/dominio/iva-de-la-factura.js';
import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

export class MesSinTerminar extends ReglaDeNegocioInfringida {
  readonly codigo = 'mes_sin_terminar';

  constructor() {
    super('El ajuste se confirma cuando el mes ya terminó.');
  }
}

/** Una línea de una venta sin factura, con los datos de su venta. */
export interface LineaSinFactura {
  ventaId: string;
  numero: number | null;
  fechaDeEntrega: string;
  clienteId: string | null;
  nombreDelCliente: string;
  estadoFiscal: string;
  totalCentavos: number;
  pagadoCentavos: number;
  conIva: boolean;
  /** El día en que se certificó o se anuló después del mes; `null` si sigue sin factura. */
  cerradaEl: string | null;
  ajustada: boolean;
  esServicio: boolean;
  claseFiscal: string;
  conceptoDeIngresoId: string | null;
  lineaCentavos: number;
}

export interface VentaSinFactura extends Omit<
  LineaSinFactura,
  'conIva' | 'esServicio' | 'claseFiscal' | 'conceptoDeIngresoId' | 'lineaCentavos'
> {
  ingresos: { conceptoDeIngresoId: string | null; montoCentavos: number }[];
  ivaCentavos: number;
  /** En un servicio, solo el IVA de lo ya pagado. */
  ivaExigibleCentavos: number;
}

/** El primer y el último día de un mes `AAAA-MM`. */
export function rangoDelMes(mes: string): { inicio: string; fin: string } {
  const [anio, numero] = mes.split('-').map(Number) as [number, number];
  const ultimo = new Date(Date.UTC(anio, numero, 0)).getUTCDate();
  return { inicio: `${mes}-01`, fin: `${mes}-${ultimo}` };
}

const ivaDe = (linea: LineaSinFactura): bigint =>
  linea.conIva && linea.claseFiscal === 'gravada' ? ivaDeLaLineaEnMillonesimas(linea.lineaCentavos) : 0n;

/** Lo vendido sin IVA por concepto; el redondeo se acumula para que todo sume el total exacto. */
function montos(lineas: LineaSinFactura[]): Pick<VentaSinFactura, 'ingresos' | 'ivaCentavos'> {
  const porConcepto = new Map<string | null, { total: number; iva: bigint }>();
  for (const linea of lineas) {
    const previo = porConcepto.get(linea.conceptoDeIngresoId) ?? { total: 0, iva: 0n };
    const suma = { total: previo.total + linea.lineaCentavos, iva: previo.iva + ivaDe(linea) };
    porConcepto.set(linea.conceptoDeIngresoId, suma);
  }
  let exacto = 0n;
  const ingresos = [...porConcepto].map(([conceptoDeIngresoId, { total, iva }]) => {
    const antes = aCentavosDesdeMillonesimas(exacto);
    exacto += iva;
    return { conceptoDeIngresoId, montoCentavos: total - (aCentavosDesdeMillonesimas(exacto) - antes) };
  });
  return { ingresos, ivaCentavos: aCentavosDesdeMillonesimas(exacto) };
}

function ventaDe(lineas: LineaSinFactura[]): VentaSinFactura {
  const { conIva, esServicio, claseFiscal, conceptoDeIngresoId, lineaCentavos, ...venta } = lineas[0]!;
  const calculado = montos(lineas);
  const soloServicios = lineas.every((linea) => linea.esServicio);
  const pagado = Math.min(venta.pagadoCentavos, venta.totalCentavos);
  const ivaExigibleCentavos = soloServicios
    ? Math.round((calculado.ivaCentavos * pagado) / venta.totalCentavos)
    : calculado.ivaCentavos;
  return { ...venta, ...calculado, ivaExigibleCentavos };
}

export function ventasSinFacturaDe(lineas: readonly LineaSinFactura[]): VentaSinFactura[] {
  const porVenta = new Map<string, LineaSinFactura[]>();
  for (const linea of lineas) porVenta.set(linea.ventaId, [...(porVenta.get(linea.ventaId) ?? []), linea]);
  return [...porVenta.values()].map(ventaDe);
}
