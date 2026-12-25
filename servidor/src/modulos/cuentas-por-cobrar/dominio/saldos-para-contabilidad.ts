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
 * Cada saldo de la cartera en la cuenta donde lo dejó su partida: lo que se debe y las notas sin aplicar, en Clientes;
 * el dinero sin aplicar y lo que ya estaba a favor al empezar, en Anticipos de clientes.
 */
function movimientos({ documentos, recibos }: CarteraAlCorte): Movimiento[] {
  return [
    ...documentos.map((documento) => {
      const aFavor = documento.lado === 'abono';
      const rol = aFavor && documento.esSaldoInicial ? ('anticipos_de_clientes' as const) : ('clientes' as const);
      return { ...documento, rol, montoCentavos: aFavor ? -documento.saldoCentavos : documento.saldoCentavos };
    }),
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
