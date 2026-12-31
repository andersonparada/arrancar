import { SaldoDeNotaPorCompletar } from '../../../../core/compartido/aplicacion/errores.js';
import { OrigenDeDevolucionInvalido, SaldoAFavorInsuficiente } from '../../../dominio/errores-de-saldos.js';
import { etiquetaDe, type DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import type { OrigenDeDevolucion } from '../../../dominio/devolucion.js';
import { exigirCobroConSaldo, type CobroConSaldo } from '../../../dominio/saldo-a-favor.js';
import type { DependenciasDeDevolver } from './dependencias-de-devoluciones.js';

/** Los orígenes ya bloqueados y comprobados. */
export interface OrigenesRevisados {
  cobros: CobroConSaldo[];
  /** Las fechas de los recibos de donde sale el dinero: la devolución no puede ser anterior. */
  fechas: string[];
  /** Las notas o saldos a favor de donde sale: tampoco antes de que entraran a la cartera. */
  notas: DocumentoPorCobrar[];
  /** Lo que le queda libre a cada nota, en centavos. */
  libres: ReadonlyMap<string, number>;
  /** Alguno de los recibos o notas vino como saldo inicial. */
  hayInicial: boolean;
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
    let hayInicial = false;
    for (const origen of ordenados(conIndice.filter(({ cobroId }) => cobroId !== null))) {
      const cobro = await this.recibo(clienteId, origen);
      cobros.push(cobro);
      fechas.push(cobro.fecha);
      hayInicial ||= cobro.forma === 'saldo_inicial';
    }
    const notas: DocumentoPorCobrar[] = [];
    const libres = new Map<string, number>();
    for (const origen of ordenados(conIndice.filter(({ abonoId }) => abonoId !== null))) {
      const { nota, libre } = await this.nota(clienteId, origen);
      notas.push(nota);
      libres.set(nota.id, libre);
      hayInicial ||= nota.origen === 'saldo_inicial';
    }
    return { cobros, fechas, notas, libres, hayInicial };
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

  private async nota(clienteId: string, origen: OrigenConIndice) {
    const { documentos, consultas } = this.dependencias;
    const documento = await documentos.buscarPorId(origen.abonoId!, true);
    if (!documento || !esNotaDelCliente(documento, clienteId)) throw new OrigenDeDevolucionInvalido(origen.indice);
    if (await this.dependencias.saldosDeDevoluciones.deNotaPorCompletar(documento.id)) {
      throw new SaldoDeNotaPorCompletar();
    }
    const libre = (await consultas.buscar(documento.id))?.saldoCentavos ?? 0;
    if (origen.montoCentavos > libre) throw new SaldoAFavorInsuficiente(etiquetaDe(documento), libre);
    return { nota: documento, libre };
  }
}

const esNotaDelCliente = (documento: DocumentoPorCobrar, clienteId: string): boolean =>
  documento.clase === 'abono' && documento.estado === 'vigente' && documento.clienteId === clienteId;

type OrigenConIndice = OrigenDeDevolucion & { indice: number };

const ordenados = (origenes: OrigenConIndice[]): OrigenConIndice[] =>
  [...origenes].sort((a, b) => (a.cobroId ?? a.abonoId!).localeCompare(b.cobroId ?? b.abonoId!));
