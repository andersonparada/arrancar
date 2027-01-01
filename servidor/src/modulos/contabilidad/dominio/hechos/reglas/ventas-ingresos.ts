import { sinIvaPorLlave } from '../../../../core/compartido/dominio/iva-de-la-factura.js';
import type { LineaPlanificada } from '../plan-de-hecho.js';

/** Lo que estas reglas miran de una línea vendida o devuelta sin factura. */
export interface LineaSinFacturaVendida {
  tipo?: string;
  claseFiscal?: string;
  conceptoDeIngresoId: string | null;
  totalCentavos: number;
  /** En una devolución, el IVA que Ventas ya calculó para esta línea (D6). */
  ivaCentavos?: number;
}

export interface VendidoSinFactura {
  inscrita: boolean;
  regimenIva: string | null;
  condicion?: string;
  lineas: readonly LineaSinFacturaVendida[];
}

/** Solo el régimen general separa el IVA; los demás, y la empresa no inscrita, llevan el total a las ventas. */
const separaIva = ({ inscrita, regimenIva }: VendidoSinFactura): boolean => inscrita && regimenIva === 'general';

/**
 * Lo que impide separar el IVA pendiente; `null` si nada. El de un servicio que no es de contado se debe al cobrarlo y
 * todavía no tiene partida (`docs/modulos/diseno-ventas-y-caja.md` §24.8-H, P-4).
 */
export function porQueNoSeSeparaElIva(vendido: VendidoSinFactura): string | null {
  if (!separaIva(vendido)) return null;
  if (vendido.lineas.some(({ claseFiscal }) => !claseFiscal)) return 'La venta no dice qué parte es gravada.';
  const gravaServicio = vendido.lineas.some((l) => l.tipo === 'servicio' && l.claseFiscal === 'gravada');
  return gravaServicio && vendido.condicion !== 'contado'
    ? 'La venta al crédito de un servicio en el régimen general todavía no se registra sola.'
    : null;
}

/** Con el IVA de cada línea ya dicho, cada concepto lleva lo suyo menos ese IVA: no se vuelve a calcular. */
function conElIvaDicho(lineas: readonly LineaSinFacturaVendida[]) {
  const porLlave = new Map<string | null, number>();
  for (const { conceptoDeIngresoId, totalCentavos, ivaCentavos = 0 } of lineas) {
    porLlave.set(conceptoDeIngresoId, (porLlave.get(conceptoDeIngresoId) ?? 0) + totalCentavos - ivaCentavos);
  }
  return {
    ingresos: [...porLlave].map(([llave, montoCentavos]) => ({ llave, montoCentavos })).filter((i) => i.montoCentavos),
    ivaCentavos: lineas.reduce((suma, linea) => suma + (linea.ivaCentavos ?? 0), 0),
  };
}

/** El mismo cálculo de la factura: gravado ÷ 1.12, con el redondeo acumulado. */
const calculado = (lineas: readonly LineaSinFacturaVendida[], conIva: boolean) =>
  sinIvaPorLlave(
    lineas.map(({ conceptoDeIngresoId, totalCentavos, claseFiscal }) => ({
      ...{ llave: conceptoDeIngresoId, totalCentavos },
      gravado: conIva && claseFiscal === 'gravada',
    })),
  );

/**
 * Los ingresos por concepto (la llave de su cuenta) y, en el régimen general, el IVA pendiente de documentar de lo
 * gravado: gravado ÷ 1.12 y exento a las ventas; el resto, al IVA (§17). `lado` es donde van: haber al vender.
 */
export function ingresosSinFactura(vendido: VendidoSinFactura, lado: 'debe' | 'haber'): LineaPlanificada[] {
  const conIva = separaIva(vendido);
  const dicho = conIva && vendido.lineas.every(({ ivaCentavos }) => ivaCentavos !== undefined);
  const { ingresos, ivaCentavos } = dicho ? conElIvaDicho(vendido.lineas) : calculado(vendido.lineas, conIva);
  const en = (monto: number) => (lado === 'debe' ? { debe: monto, haber: 0 } : { debe: 0, haber: monto });
  return [
    ...ingresos.map(({ llave, montoCentavos }) => ({
      rol: 'ingresos_por_ventas' as const,
      llave,
      ...en(montoCentavos),
    })),
    ...(ivaCentavos > 0 ? [{ rol: 'iva_pendiente_de_documentar' as const, ...en(ivaCentavos) }] : []),
  ];
}
