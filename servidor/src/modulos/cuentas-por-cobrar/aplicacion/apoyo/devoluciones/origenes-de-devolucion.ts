import { OrigenDeDevolucionInvalido, SaldoAFavorInsuficiente } from '../../../dominio/errores-de-saldos.js';
import { etiquetaDe, type DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import type { OrigenDeDevolucion } from '../../../dominio/devolucion.js';
import { exigirCobroConSaldo, type CobroConSaldo } from '../../../dominio/saldo-a-favor.js';
import type { DependenciasDeDevolver } from './dependencias-de-devoluciones.js';

/** Los orígenes ya bloqueados y comprobados. */
export interface OrigenesRevisados {
  cobros: CobroConSaldo[];
  /** Las fechas de los hechos de donde sale el dinero: la devolución no puede ser anterior. */
  fechas: string[];
}

/**
 * Bloquea los recibos y las notas de donde sale la devolución (primero los recibos, luego las notas, en orden de id, para
 * no cruzarse con otra operación) y comprueba que sean del cliente y que el monto quepa en lo que les queda libre.
 */
export class OrigenesDeDevolucion {
  constructor(private readonly dependencias: DependenciasDeDevolver) {}

  /** @throws OrigenDeDevolucionInvalido, CobroSinSaldoAFavor, SaldoAFavorInsuficiente */
  async revisar(clienteId: string, origenes: readonly OrigenDeDevolucion[]): Promise<OrigenesRevisados> {
    const conIndice = origenes.map((origen, indice) => ({ ...origen, indice }));
    const cobros: CobroConSaldo[] = [];
    const fechas: string[] = [];
    for (const origen of ordenados(conIndice.filter(({ cobroId }) => cobroId !== null))) {
      const cobro = await this.recibo(clienteId, origen);
      cobros.push(cobro);
      fechas.push(cobro.fecha);
    }
    for (const origen of ordenados(conIndice.filter(({ abonoId }) => abonoId !== null))) {
      fechas.push(await this.nota(clienteId, origen));
    }
    return { cobros, fechas };
  }

  private async recibo(clienteId: string, origen: OrigenConIndice): Promise<CobroConSaldo> {
    const cobro = await this.dependencias.saldos.bloquear(origen.cobroId!);
    if (!cobro || cobro.clienteId !== clienteId) throw new OrigenDeDevolucionInvalido(origen.indice);
    exigirCobroConSaldo(cobro);
    if (origen.montoCentavos > cobro.libreCentavos) {
      throw new SaldoAFavorInsuficiente(`el recibo ${cobro.numeroImpreso ?? ''}`.trim(), cobro.libreCentavos);
    }
    return cobro;
  }

  /** @returns la fecha de la nota. */
  private async nota(clienteId: string, origen: OrigenConIndice): Promise<string> {
    const { documentos, consultas } = this.dependencias;
    const documento = await documentos.buscarPorId(origen.abonoId!, true);
    if (!documento || !esNotaDelCliente(documento, clienteId)) throw new OrigenDeDevolucionInvalido(origen.indice);
    const libre = (await consultas.buscar(documento.id))?.saldoCentavos ?? 0;
    if (origen.montoCentavos > libre) throw new SaldoAFavorInsuficiente(etiquetaDe(documento), libre);
    return documento.fechaEmision;
  }
}

const esNotaDelCliente = (documento: DocumentoPorCobrar, clienteId: string): boolean =>
  documento.clase === 'abono' && documento.estado === 'vigente' && documento.clienteId === clienteId;

type OrigenConIndice = OrigenDeDevolucion & { indice: number };

const ordenados = (origenes: OrigenConIndice[]): OrigenConIndice[] =>
  [...origenes].sort((a, b) => (a.cobroId ?? a.abonoId!).localeCompare(b.cobroId ?? b.abonoId!));
