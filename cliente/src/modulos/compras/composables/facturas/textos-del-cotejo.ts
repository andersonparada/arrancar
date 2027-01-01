import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Diferencia, EstadoDelCotejo, FacturaLigada, MotivoSinComprobar } from '../../servicios/facturas.api';

export const ESTADOS_DEL_COTEJO: Record<EstadoDelCotejo, string> = {
  coincide: 'Coincide con lo pedido y lo recibido',
  con_diferencias: 'Hay diferencias',
  sin_orden: 'Sin facturas',
  no_se_pudo_comprobar: 'No se pudo revisar todo',
};

export const MOTIVOS_SIN_COMPROBAR: Record<MotivoSinComprobar, string> = {
  sin_precio: 'No se había pactado precio.',
  otra_moneda: 'La factura está en otra moneda.',
  por_repartir: 'Hay mercadería de la factura todavía por repartir.',
  parte_sin_orden: 'Una parte de la factura no está ligada a ninguna orden.',
};

const CLASES = {
  precio: 'Cobraron más caro',
  cantidad: 'Cobraron más de lo que llegó',
  sin_recibir: 'Cobraron algo que no ha llegado',
} as const;

export function textoDeDiferencia({ clase, monto, aceptada }: Diferencia, moneda: string): string {
  const cuanto = monto ? `: ${formatearMonto(monto, moneda)}` : '';
  return `${CLASES[clase]}${cuanto}${aceptada ? ' (aceptada)' : ''}`;
}

export const hayPorAceptar = (diferencias: readonly Diferencia[]): boolean => diferencias.some((d) => !d.aceptada);

/** La factura con la que se aceptan las diferencias: la primera que cobra. */
export const facturaQueCobra = (facturas: readonly FacturaLigada[]): FacturaLigada | undefined =>
  facturas.find((f) => f.tipo !== 'nota_de_credito');

export const nombreDeDocumento = ({ tipo, numero }: Pick<FacturaLigada, 'tipo' | 'numero'>): string => {
  if (tipo === 'nota_de_credito') return `Nota de crédito ${numero}`;
  if (tipo === 'nota_de_debito') return `Nota de débito ${numero}`;
  return tipo === 'recibo' ? `Recibo ${numero}` : `Factura ${numero}`;
};
