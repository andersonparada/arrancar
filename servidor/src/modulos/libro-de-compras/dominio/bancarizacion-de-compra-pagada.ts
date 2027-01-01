import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { EfectoFiscalDeBancarizacion } from '../../core/contratos/libro-de-compras.contratos.js';
import type { FormaGuardada, MedioDelTercero } from './pago-de-documento.js';

const quetzales = (centavos: number): string => {
  const [enteros = '0', decimales = '00'] = deCentavos(centavos).split('.');
  return `Q${enteros.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${decimales}`;
};

export interface EntradaDeCompraPagada {
  forma: FormaGuardada;
  medio: MedioDelTercero | null;
  /** Lo pagado al proveedor en el mes por todos los módulos, sin este pago. */
  pagadoAntes: number;
  /** De eso, lo pagado en efectivo. */
  efectivoAntes: number;
  /** Lo que cuenta de este documento (total menos notas, antes de retenciones). */
  monto: number;
  umbral: number;
  /** Lo que la empresa perdería según su régimen; `null` si no hay datos fiscales para saberlo. */
  efecto: EfectoFiscalDeBancarizacion | null;
}

export interface AvisoDeCompraPagada {
  aviso: string | null;
  /** El pago en efectivo quedó sin bancarizar. */
  sinBancarizar: boolean;
}

const SIN_AVISO: AvisoDeCompraPagada = { aviso: null, sinBancarizar: false };

export const AVISO_DEL_DUENO =
  'Guarde el comprobante del banco y una constancia del proveedor. Consulte a su contador si hace falta otro documento.';

const SOBRE_LAS_ANTERIORES =
  'Revise las facturas anteriores que pagó en efectivo: si alguna tomó crédito de IVA y no la declaró, anúlela y ' +
  'regístrela sin crédito; si ya la declaró, rectifique.';

/** Si el pago fue en efectivo: el de la empresa o el que puso el dueño o un socio sin pasar por un banco. */
export const fueEnEfectivo = (forma: FormaGuardada, medio: MedioDelTercero | null): boolean =>
  forma === 'efectivo' || (forma === 'propietario' && medio === 'efectivo');

/** Solo se nombra lo que la empresa puede perder según su régimen. No se cita el decreto (falta cotejarlo). */
function consecuencia(efecto: EfectoFiscalDeBancarizacion | null): string {
  if (efecto === null) return 'Consulte a su contador.';
  if (efecto.iva) {
    return (
      'La factura quedó con crédito de IVA: si todavía no la declaró, anúlela y regístrela sin crédito; ' +
      'si ya la declaró, rectifique. Consulte a su contador.'
    );
  }
  return 'Ese gasto puede no ser deducible del ISR; consulte a su contador.';
}

function avisoEnEfectivo(entrada: EntradaDeCompraPagada, suma: number): AvisoDeCompraPagada {
  const { efecto, umbral } = entrada;
  const nadaQuePerder = efecto !== null && !efecto.iva && !efecto.isr;
  if (nadaQuePerder && entrada.efectivoAntes === 0) return { aviso: null, sinBancarizar: true };
  const partes = [
    `Este mes le pagó ${quetzales(suma)} a este proveedor y hay pagos en efectivo.`,
    `Desde ${quetzales(umbral)} la ley pide pagar por banco.`,
    nadaQuePerder ? '' : consecuencia(efecto),
    entrada.efectivoAntes > 0 ? SOBRE_LAS_ANTERIORES : '',
  ];
  return { aviso: partes.filter(Boolean).join(' '), sinBancarizar: true };
}

/**
 * El aviso de un pago que llega al límite de bancarización. Nunca bloquea: el pago ya ocurrió. La marca depende solo de
 * haber pagado en efectivo desde el límite; el texto, del régimen.
 */
export function avisoDeBancarizacion(entrada: EntradaDeCompraPagada): AvisoDeCompraPagada {
  const suma = entrada.pagadoAntes + entrada.monto;
  if (suma < entrada.umbral) return SIN_AVISO;
  if (fueEnEfectivo(entrada.forma, entrada.medio)) return avisoEnEfectivo(entrada, suma);
  if (entrada.forma === 'por_aclarar') {
    const aviso = `Con esta compra llega a ${quetzales(suma)} este mes con este proveedor. Aclare con qué se pagó.`;
    return { aviso, sinBancarizar: false };
  }
  if (entrada.forma === 'propietario') return { aviso: AVISO_DEL_DUENO, sinBancarizar: false };
  if (entrada.efectivoAntes === 0) return SIN_AVISO;
  const aviso =
    `Este mes le pagó ${quetzales(suma)} a este proveedor y antes hubo pagos en efectivo. ` +
    'Si ya declaró el IVA de esas facturas, rectifique; si no, anúlelas y regístrelas sin crédito.';
  return { aviso, sinBancarizar: false };
}
