export const AVISO_DE_PEDIR_FACTURA_PARA_EL_CREDITO =
  'Sin factura no hay crédito de IVA y el gasto puede no rebajar el ISR. Pida la factura.';

export const AVISO_DE_PAGO_POR_BANCO = 'Desde Q30,000 el pago va por banco.';

export const AVISO_DE_CONSTANCIA_DE_NEGATIVA =
  'El proveedor está inscrito: la factura especial solo procede si consta que se negó a facturar.';

/** Q30,000.00: desde aquí el pago debe quedar en el sistema bancario. */
const PAGO_POR_BANCO = 3_000_000n;

export interface VendedorSinFactura {
  esPersonaIndividual: boolean;
  /** Nulo si no se sabe su régimen. */
  regimenDeIva: string | null;
}

export interface SalidaSinFactura {
  /** El documento del Libro de compras que se registra y luego se liga a la entrada. */
  documento: 'factura_especial' | 'recibo';
  pideConstanciaDeNegativa: boolean;
  avisos: string[];
}

const estaInscrito = ({ regimenDeIva }: VendedorSinFactura) =>
  regimenDeIva !== null && regimenDeIva !== 'sin_inscripcion';

/**
 * «No me van a dar factura» (§7): factura especial solo a una persona individual; en los demás casos, recibo sin FEL.
 * El total lo escribe la persona: no se le suma IVA.
 */
export function salidaSinFactura(vendedor: VendedorSinFactura, totalCentavos: bigint | null): SalidaSinFactura {
  const especial = vendedor.esPersonaIndividual;
  const pideConstanciaDeNegativa = especial && estaInscrito(vendedor);
  const porBanco = totalCentavos !== null && totalCentavos >= PAGO_POR_BANCO;
  return {
    documento: especial ? 'factura_especial' : 'recibo',
    pideConstanciaDeNegativa,
    avisos: [
      AVISO_DE_PEDIR_FACTURA_PARA_EL_CREDITO,
      ...(pideConstanciaDeNegativa ? [AVISO_DE_CONSTANCIA_DE_NEGATIVA] : []),
      ...(porBanco ? [AVISO_DE_PAGO_POR_BANCO] : []),
    ],
  };
}
