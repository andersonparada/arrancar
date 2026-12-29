/** Nota de débito y rebaja sobre una venta que facturó el certificador (§8.5, FEL-C12). Sin base ni red. */
import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { tipoDeNotaDe } from './camino-de-devolucion.js';
import type { LineaPorCertificar } from './documento-por-certificar.js';
import type { ClaseFiscalDeProducto } from './producto.js';
import type { ReceptorDeLaVenta } from './receptor-de-factura.js';

export const CLASES_DE_NOTA_DE_VENTA = ['debito', 'rebaja'] as const;
export type ClaseDeNotaDeVenta = (typeof CLASES_DE_NOTA_DE_VENTA)[number];

export const ESTADOS_DE_NOTA_DE_VENTA = ['en_tramite', 'hecha', 'rechazada'] as const;
export type EstadoDeNotaDeVenta = (typeof ESTADOS_DE_NOTA_DE_VENTA)[number];

export type TipoDeNotaDeVenta = 'NDEB' | 'NCRE' | 'NABN';

/** La rebaja usa la nota que rebaja esa factura (crédito o abono); el débito, siempre la de débito. */
export const tipoDeNotaDeVenta = (clase: ClaseDeNotaDeVenta, tipoDteDeLaFactura: string): TipoDeNotaDeVenta =>
  clase === 'debito' ? 'NDEB' : tipoDeNotaDe(tipoDteDeLaFactura);

export class NotaDeVentaNoAdmitida extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_de_venta_no_admitida';
}

export class NotaDeVentaEnTramite extends ReglaDeNegocioInfringida {
  readonly codigo = 'nota_en_tramite';

  constructor() {
    super('Hay una nota de esta venta esperando al certificador: espere su respuesta antes de seguir.');
  }
}

export class InteresNoVaEnLaNota extends DatoInvalido {
  readonly codigo = 'interes_no_va_en_la_nota';
}

export interface VentaParaNota {
  estado: 'vigente' | 'anulada';
  estadoFiscal: string;
  entregada: boolean;
  clienteId: string | null;
  claseDeReceptor: ReceptorDeLaVenta['clase'] | null;
  /** Ante la SAT, la factura sigue vigente. */
  facturaVigente: boolean;
  /** Ajuste de la instalación. */
  notasAConsumidorFinal: boolean;
}

/** Por qué no cabe una nota sobre esta venta; `null` si cabe. */
export function razonParaNoHacerNota(venta: VentaParaNota): string | null {
  if (venta.estado !== 'vigente' || !venta.facturaVigente) return 'La venta o su factura ya no están vigentes.';
  if (venta.estadoFiscal !== 'certificado') return 'La venta todavía no tiene su factura certificada.';
  if (!venta.entregada) return 'La venta no se ha entregado.';
  if (venta.clienteId === null) {
    return 'La venta no tiene ficha de cliente: sin ella el Libro de ventas no puede anotar la nota.';
  }
  if (venta.claseDeReceptor === 'cf' && !venta.notasAConsumidorFinal) {
    return 'La factura es a consumidor final y no admite notas.';
  }
  return null;
}

export interface TratamientoFiscal {
  claseFiscal: ClaseFiscalDeProducto;
  escenarioDeExencion: number | null;
}

/** La nota hereda la clase fiscal de la venta si todas sus líneas la comparten; si no, va gravada. */
export function tratamientoDeLaNota(lineas: readonly LineaPorCertificar[]): TratamientoFiscal {
  const [primera] = lineas;
  const igual = (linea: LineaPorCertificar) =>
    linea.claseFiscal === primera!.claseFiscal && linea.escenarioDeExencion === primera!.escenarioDeExencion;
  if (!primera || !lineas.every(igual)) return { claseFiscal: 'gravada', escenarioDeExencion: null };
  return { claseFiscal: primera.claseFiscal, escenarioDeExencion: primera.escenarioDeExencion };
}

/** El interés solo se cobra con nota de débito, y nunca más de lo pendiente. */
export function exigirInteresDeLaNota(
  nota: { clase: ClaseDeNotaDeVenta; montoCentavos: number },
  pendienteCentavos: number | null,
): void {
  if (nota.clase !== 'debito') throw new InteresNoVaEnLaNota('El interés por mora se cobra con nota de débito.');
  if (pendienteCentavos === null) {
    throw new InteresNoVaEnLaNota(
      'El interés de esta venta no se puede cobrar con nota de débito: revíselo en la pantalla de intereses.',
    );
  }
  if (nota.montoCentavos > pendienteCentavos) {
    throw new InteresNoVaEnLaNota(
      `El interés pendiente es Q${(pendienteCentavos / 100).toFixed(2)}: la nota no puede cobrar más.`,
    );
  }
}
