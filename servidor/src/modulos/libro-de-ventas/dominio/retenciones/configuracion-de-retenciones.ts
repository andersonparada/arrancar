import { aCentesimasDeConfiguracion, dividirRedondeando } from '../aritmetica-fiscal.js';

/** Tasas en centésimas (15 % → 1500) y montos en centavos, ya convertidos de la configuración de Libro de compras. */
export interface ConfiguracionDeRetenciones {
  porcentajeExportadorAgropecuario: number;
  porcentajeExportador: number;
  porcentajeContribuyenteEspecial: number;
  porcentajeOtroAgente: number;
  porcentajeSectorPublico: number;
  porcentajePequenoContribuyente: number;
  porcentajeIsrPrimerTramo: number;
  porcentajeIsrExcedente: number;
  porcentajeIsrFacturaEspecial: number;
  minimoIva: number;
  minimoSectorPublico: number;
  umbralPequenoContribuyente: number;
  limitePrimerTramoIsr: number;
  minimoIsr: number;
}

const RAIZ_IVA = 'libro-de-compras.retenciones_iva';
const RAIZ_ISR = 'libro-de-compras.retenciones_isr';

/** Las claves de Libro de compras que usan las retenciones de ventas: la ley es una sola (§7.3). */
export const CLAVES_DE_RETENCIONES = [
  `${RAIZ_IVA}.exportador_agropecuario`,
  `${RAIZ_IVA}.exportador`,
  `${RAIZ_IVA}.contribuyente_especial`,
  `${RAIZ_IVA}.otro_agente`,
  `${RAIZ_IVA}.sector_publico`,
  `${RAIZ_IVA}.pequeno_contribuyente`,
  `${RAIZ_ISR}.tasa_primer_tramo`,
  `${RAIZ_ISR}.tasa_excedente`,
  `${RAIZ_ISR}.factura_especial`,
  `${RAIZ_IVA}.minimo`,
  `${RAIZ_IVA}.minimo_sector_publico`,
  `${RAIZ_IVA}.umbral_pequeno_contribuyente`,
  `${RAIZ_ISR}.limite_primer_tramo`,
  `${RAIZ_ISR}.minimo`,
] as const;

/** Convierte las variables (porcentajes y quetzales como números) en centésimas y centavos enteros. */
export function configuracionDeRetenciones(valor: (clave: string) => number): ConfiguracionDeRetenciones {
  const porcentaje = (clave: string) => aCentesimasDeConfiguracion(valor(clave));
  const monto = (clave: string) => Math.round(valor(clave) * 100);
  return {
    porcentajeExportadorAgropecuario: porcentaje(`${RAIZ_IVA}.exportador_agropecuario`),
    porcentajeExportador: porcentaje(`${RAIZ_IVA}.exportador`),
    porcentajeContribuyenteEspecial: porcentaje(`${RAIZ_IVA}.contribuyente_especial`),
    porcentajeOtroAgente: porcentaje(`${RAIZ_IVA}.otro_agente`),
    porcentajeSectorPublico: porcentaje(`${RAIZ_IVA}.sector_publico`),
    porcentajePequenoContribuyente: porcentaje(`${RAIZ_IVA}.pequeno_contribuyente`),
    porcentajeIsrPrimerTramo: porcentaje(`${RAIZ_ISR}.tasa_primer_tramo`),
    porcentajeIsrExcedente: porcentaje(`${RAIZ_ISR}.tasa_excedente`),
    porcentajeIsrFacturaEspecial: porcentaje(`${RAIZ_ISR}.factura_especial`),
    minimoIva: monto(`${RAIZ_IVA}.minimo`),
    minimoSectorPublico: monto(`${RAIZ_IVA}.minimo_sector_publico`),
    umbralPequenoContribuyente: monto(`${RAIZ_IVA}.umbral_pequeno_contribuyente`),
    limitePrimerTramoIsr: monto(`${RAIZ_ISR}.limite_primer_tramo`),
    minimoIsr: monto(`${RAIZ_ISR}.minimo`),
  };
}

/** `monto × centésimas / 10000` redondeado: `porcentajeDe(10000, 1500)` es el 15 % de Q100.00. */
export function porcentajeDe(centavos: number, centesimas: number): number {
  return Number(dividirRedondeando(BigInt(centavos) * BigInt(centesimas), 10000n));
}

/** Retención por escalones, redondeada una sola vez: la tasa del primer tramo hasta el límite y la del excedente. */
export function isrPorEscalones(base: number, config: ConfiguracionDeRetenciones): number {
  const primero = Math.min(base, config.limitePrimerTramoIsr);
  const diezMilesimas =
    BigInt(primero) * BigInt(config.porcentajeIsrPrimerTramo) +
    BigInt(base - primero) * BigInt(config.porcentajeIsrExcedente);
  return Number(dividirRedondeando(diezMilesimas, 10000n));
}
