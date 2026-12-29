/**
 * Las partes de un cargo de capital. Una venta es una sola parte; una factura que regulariza comprobantes tiene una por
 * comprobante, con su vencimiento, su fecha y lo que ya se le había abonado. Lo que la factura junta y no es capital
 * (comprobantes con que se cobró interés) no genera interés.
 */
import type { Reduccion } from './calculo-de-interes.js';

export interface ParteDelCargo {
  /** El comprobante regularizado; `null` si el cargo no reemplazó ninguno. */
  origenId: string | null;
  capitalCentavos: number;
  vencimiento: string;
  emision: string;
  reducciones: Reduccion[];
}

/** Algo que bajó el cargo; `origenId` es el cargo donde se anotó primero, si vino trasladado de un comprobante. */
export interface ReduccionDelCargo extends Reduccion {
  origenId: string | null;
}

export interface CargoPorRepartir {
  cargoId: string;
  /** El total del cargo: lo que pasa de la suma de sus partes es interés ya documentado. */
  totalCentavos: number;
  partes: readonly Omit<ParteDelCargo, 'reducciones'>[];
  reducciones: readonly ReduccionDelCargo[];
}

export interface CargoRepartido {
  partes: ParteDelCargo[];
  /** Lo que falta pagar del interés que el cargo junta con el capital. */
  interesSinPagarCentavos: number;
}

interface Saldos {
  partes: (ParteDelCargo & { libre: number })[];
  interes: number;
}

/** Reparte desde la parte que venció primero (Código Civil, art. 1407), sin pasar de lo que cada una debe. */
function aLasPartes({ partes }: Saldos, { fecha, centavos }: Reduccion): void {
  let resto = centavos;
  for (const parte of partes) {
    const abono = Math.min(resto, parte.libre);
    if (abono <= 0) continue;
    parte.reducciones.push({ fecha, centavos: abono });
    parte.libre -= abono;
    resto -= abono;
  }
}

/** Un pago paga primero el interés; una nota de crédito o una retención (sin fecha) rebajan la venta. */
function directa(saldos: Saldos, { fecha, centavos }: Reduccion): void {
  const alInteres = fecha === null ? 0 : Math.min(centavos, saldos.interes);
  saldos.interes -= alInteres;
  aLasPartes(saldos, { fecha, centavos: centavos - alInteres });
}

/** Lo trasladado de un comprobante baja ese comprobante; devuelve `false` si es un abono hecho al cargo mismo. */
function trasladada(saldos: Saldos, cargoId: string, { origenId, fecha, centavos }: ReduccionDelCargo): boolean {
  if (origenId === null || origenId === cargoId) return false;
  const parte = saldos.partes.find((p) => p.origenId === origenId);
  if (parte) {
    parte.reducciones.push({ fecha, centavos });
    parte.libre -= centavos;
  } else saldos.interes -= Math.min(centavos, saldos.interes);
  return true;
}

export function repartirReducciones({ cargoId, totalCentavos, partes, reducciones }: CargoPorRepartir): CargoRepartido {
  const capital = partes.reduce((suma, p) => suma + p.capitalCentavos, 0);
  const saldos: Saldos = {
    partes: [...partes]
      .sort((a, b) => a.vencimiento.localeCompare(b.vencimiento))
      .map((p) => ({ ...p, reducciones: [], libre: p.capitalCentavos })),
    interes: Math.max(0, totalCentavos - capital),
  };
  const propias = reducciones.filter((r) => !trasladada(saldos, cargoId, r));
  propias.sort((a, b) => (a.fecha ?? '').localeCompare(b.fecha ?? ''));
  for (const reduccion of propias) directa(saldos, reduccion);
  return { partes: saldos.partes.map(({ libre: _libre, ...parte }) => parte), interesSinPagarCentavos: saldos.interes };
}
