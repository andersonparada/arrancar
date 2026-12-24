import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ReglaDeRetencionRecibida } from '../../../../core/contratos/libro-de-ventas.contratos.js';
import type { CargoParaCobrar } from '../../../dominio/cobros/lineas-del-cobro.js';
import {
  avisosDeRetencionInicial,
  referenciaDelSaldo,
  RetencionRepetidaEnElSaldo,
} from '../../../dominio/cobros/retencion-de-saldo-inicial.js';
import { compararConPendientes, type RetencionPendiente } from '../../../dominio/cobros/retencion-parecida.js';
import { etiquetaDe } from '../../../dominio/documento-por-cobrar.js';
import type { RepositorioDeCobros, RetencionesDelLibro } from '../../puertos/puertos-de-cobros.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { CargaInicial, RepositorioDeSaldosIniciales } from '../../puertos/puertos-de-saldos-iniciales.js';

export interface DependenciasDeRetencionesIniciales {
  documentos: RepositorioDeDocumentos;
  retenciones: RetencionesDelLibro;
  cobros: Pick<RepositorioDeCobros, 'retencionesDelCargo' | 'antecedentesDeRetenciones'>;
  saldosIniciales: Pick<RepositorioDeSaldosIniciales, 'buscar'>;
  cargaInicial: CargaInicial;
}

/** Una retención sobre un saldo inicial: ya registrada en el libro (con su id y referencia) o por informar. */
export interface RetencionDeSaldoInicial {
  retencionId: string | null;
  cargoId: string;
  regla: ReglaDeRetencionRecibida;
  impuesto: 'iva' | 'isr';
  montoCentavos: number;
  referencia: string | null;
  /** El campo de la petición al que se atribuye el error. */
  campo: string;
}

/**
 * Lo que Libro de ventas no puede revisar porque no hay documento suyo: una sola retención vigente por regla y saldo
 * inicial (contando las que dejó un cobro anulado), que la nueva no repita una sin descontar y los avisos. Corre con los
 * cargos bloqueados.
 */
export class RetencionesDeSaldosIniciales {
  constructor(private readonly dependencias: DependenciasDeRetencionesIniciales) {}

  /** @returns los avisos. @throws RetencionRepetidaEnElSaldo, RetencionPendienteRepetida */
  async revisar(
    operador: Operador,
    retenciones: readonly RetencionDeSaldoInicial[],
    cargos: ReadonlyMap<string, CargoParaCobrar>,
  ): Promise<string[]> {
    if (retenciones.length === 0) return [];
    const pedidas = new Set(retenciones.map(({ retencionId }) => retencionId));
    const usadas = new Map<string, Set<ReglaDeRetencionRecibida>>();
    const { fechaDeInicio } = await this.dependencias.cargaInicial.obtener(operador);
    const avisos: string[] = [];
    for (const retencion of retenciones) {
      const { documento } = cargos.get(retencion.cargoId)!;
      const reglas = usadas.get(documento.id) ?? (await this.reglasDelCargo(operador, documento.id, pedidas));
      usadas.set(documento.id, reglas);
      if (reglas.has(retencion.regla)) throw new RetencionRepetidaEnElSaldo(retencion.campo, etiquetaDe(documento));
      reglas.add(retencion.regla);
      avisos.push(...(await this.parecidas(operador, retencion, { documento, pedidas })));
      avisos.push(...(await this.avisos(retencion, documento, fechaDeInicio)));
    }
    return [...new Set(avisos)];
  }

  /** Al informar una nueva, las que el cliente tiene sin descontar: la corrección de un saldo cambia su id. */
  private async parecidas(
    operador: Operador,
    { retencionId, regla, montoCentavos, campo }: RetencionDeSaldoInicial,
    { documento, pedidas }: { documento: CargoParaCobrar['documento']; pedidas: ReadonlySet<string | null> },
  ): Promise<string[]> {
    if (retencionId !== null) return [];
    const nueva = {
      regla,
      montoCentavos,
      referencia: referenciaDelSaldo(documento),
      tipoDelDocumento: documento.tipo,
      fechaDelDocumento: documento.fechaEmision,
    };
    return compararConPendientes(nueva, await this.pendientesDe(operador, documento.clienteId, pedidas), campo);
  }

  private async pendientesDe(
    operador: Operador,
    clienteId: string,
    pedidas: ReadonlySet<string | null>,
  ): Promise<RetencionPendiente[]> {
    const { retenciones, cobros } = this.dependencias;
    const antecedentes = new Map((await cobros.antecedentesDeRetenciones(clienteId)).map((a) => [a.retencionId, a]));
    return (await retenciones.delCliente(operador, clienteId)).flatMap((una) =>
      una.referenciaDeSaldoInicial === null || pedidas.has(una.retencionId)
        ? []
        : [
            {
              regla: una.regla,
              montoCentavos: una.montoCentavos,
              referencia: una.referenciaDeSaldoInicial,
              antecedente: antecedentes.get(una.retencionId) ?? null,
            },
          ],
    );
  }

  private async reglasDelCargo(operador: Operador, cargoId: string, pedidas: ReadonlySet<string | null>) {
    const { cobros, retenciones } = this.dependencias;
    const previas = (await cobros.retencionesDelCargo(cargoId)).filter((id) => !pedidas.has(id));
    return new Set((await retenciones.reglasDe(operador, previas)).values());
  }

  private async avisos(
    retencion: RetencionDeSaldoInicial,
    documento: CargoParaCobrar['documento'],
    fechaDeInicio: string | null,
  ): Promise<string[]> {
    const saldo = await this.dependencias.saldosIniciales.buscar(documento.id);
    const { totalCentavos, fechaEmision } = documento;
    return avisosDeRetencionInicial({
      impuesto: retencion.impuesto,
      montoCentavos: retencion.montoCentavos,
      fechaEmision,
      totalCentavos,
      saldoAlInicioCentavos: saldo?.saldoAlInicioCentavos ?? totalCentavos,
      fechaDeInicio,
      referenciaDelDocumento: referenciaDelSaldo(documento),
      referenciaDeLaRetencion: retencion.referencia,
    });
  }
}
