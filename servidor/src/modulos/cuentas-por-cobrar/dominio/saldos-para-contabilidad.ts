import type { CarteraAlCorte, ClienteDeCartera } from './reportes-de-cartera/cartera-al-corte.js';

export interface SaldoDeClienteParaContabilidad {
  rol: 'clientes' | 'anticipos_de_clientes';
  clienteId: string;
  clienteNombre: string;
  /** Positivo = deudor, negativo = acreedor. */
  montoCentavos: number;
}

interface Movimiento extends ClienteDeCartera {
  rol: SaldoDeClienteParaContabilidad['rol'];
  montoCentavos: number;
}

/**
 * Cada saldo de la cartera en la cuenta donde lo dejó su partida: lo que se debe y las notas sin aplicar (también las
 * del saldo inicial, que al aplicarse no avisan), en Clientes; el dinero sin aplicar, en Anticipos de clientes.
 */
function movimientos({ documentos, recibos }: CarteraAlCorte): Movimiento[] {
  return [
    ...documentos.map((documento) => ({
      ...documento,
      rol: 'clientes' as const,
      montoCentavos: documento.lado === 'abono' ? -documento.saldoCentavos : documento.saldoCentavos,
    })),
    ...recibos.map((recibo) => ({
      ...recibo,
      rol: 'anticipos_de_clientes' as const,
      montoCentavos: -recibo.saldoCentavos,
    })),
  ];
}

/** Un saldo por cliente y cuenta; los que quedan en cero no salen. */
export function saldosDeClientes(cartera: CarteraAlCorte): SaldoDeClienteParaContabilidad[] {
  const porCliente = new Map<string, SaldoDeClienteParaContabilidad>();
  for (const { rol, clienteId, clienteNombre, montoCentavos } of movimientos(cartera)) {
    const llave = `${rol}|${clienteId}`;
    const previo = porCliente.get(llave)?.montoCentavos ?? 0;
    porCliente.set(llave, { rol, clienteId, clienteNombre, montoCentavos: previo + montoCentavos });
  }
  return [...porCliente.values()].filter(({ montoCentavos }) => montoCentavos !== 0);
}
