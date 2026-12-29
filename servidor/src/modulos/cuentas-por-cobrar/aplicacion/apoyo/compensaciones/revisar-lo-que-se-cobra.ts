import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { claseUnicaDeRecibo, claseDeReciboDe, type ClaseDeRecibo } from '../../../dominio/cobros/clases-de-recibo.js';
import { exigirQueCabenEnCadaCargo, type CargoParaCobrar } from '../../../dominio/cobros/lineas-del-cobro.js';
import {
  FaltaDescontarRetencion,
  FechaDeCompensacionInvalida,
  RetencionPorConfirmarAlCobrar,
} from '../../../dominio/compensaciones/errores.js';
import { exigirLineasValidas } from '../../../dominio/aplicacion-de-abono.js';
import { diaDeEntrada, etiquetaDe, type DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { hayDeSaldoInicial } from '../../../dominio/fecha-de-inicio.js';
import { CargosDelCobro } from '../cobros/cargos-del-cobro.js';
import type { CompensacionPorRegistrar } from './peticion-de-compensacion.js';
import type { DependenciasDeCompensaciones } from './dependencias-de-compensaciones.js';

export interface LoQueSeCobra {
  cargos: Map<string, CargoParaCobrar>;
  claseDeRecibo: ClaseDeRecibo;
}

/** Las reglas del lado por cobrar, con los cargos ya bloqueados en orden de id. */
export class RevisorDeLoQueSeCobra {
  private readonly cargos: CargosDelCobro;

  constructor(private readonly dependencias: DependenciasDeCompensaciones) {
    this.cargos = new CargosDelCobro(dependencias);
  }

  /**
   * @throws CargoNoDisponible, AplicacionMayorQueElSaldo, RecibosDeDosClases, FechaDeCompensacionInvalida,
   * FaltaDescontarRetencion, RetencionPorConfirmarAlCobrar
   */
  async revisar(operador: Operador, pedido: CompensacionPorRegistrar): Promise<LoQueSeCobra> {
    const lineas = pedido.porCobrar;
    exigirLineasValidas(lineas);
    const indices = new Map(lineas.map(({ cargoId }, indice) => [cargoId, indice]));
    const cargos = await this.cargos.cargar(pedido.clienteId, indices);
    const documentos = [...cargos.values()].map(({ documento }) => documento);
    exigirQueCabenEnCadaCargo(cargos, { lineas, retenciones: [] });
    const claseDeRecibo = claseUnicaDeRecibo(documentos);
    await this.exigirFecha(operador, pedido.fecha, documentos);
    await this.exigirRetencionesDescontadas(operador, pedido, cargos);
    await this.exigirRetencionConfirmada(pedido, documentos);
    return { cargos, claseDeRecibo };
  }

  /** Ni antes de que exista lo que se cobra ni, si hay saldos iniciales, antes de la fecha de inicio. */
  private async exigirFecha(operador: Operador, fecha: string, documentos: readonly DocumentoPorCobrar[]) {
    const { fechaDeInicio } = await this.dependencias.cargaInicial.obtener(operador);
    const inicio = hayDeSaldoInicial(documentos) ? fechaDeInicio : null;
    const minimas = [...documentos.map(diaDeEntrada), ...(inicio ? [inicio] : [])].sort();
    const minima = minimas.at(-1)!;
    if (fecha < minima) throw new FechaDeCompensacionInvalida(minima);
  }

  /** Lo que el cliente ya informó que retuvo no se compensa: primero se descuenta. */
  private async exigirRetencionesDescontadas(
    operador: Operador,
    { clienteId, porCobrar }: CompensacionPorRegistrar,
    cargos: ReadonlyMap<string, CargoParaCobrar>,
  ): Promise<void> {
    const ids = [...cargos.values()].flatMap(({ documento }) => documento.documentoId ?? []);
    const pendientes = await this.dependencias.retenciones.sinDescontar(operador, clienteId, ids);
    for (const { cargoId, montoCentavos } of porCobrar) {
      const { documento, saldoCentavos } = cargos.get(cargoId)!;
      const pendiente = pendientes.get(documento.documentoId ?? '') ?? 0;
      if (pendiente > 0 && montoCentavos > saldoCentavos - pendiente) {
        throw new FaltaDescontarRetencion(etiquetaDe(documento), pendiente);
      }
    }
  }

  /** A un cliente que retiene, una factura sin ninguna retención puede llegarle después con la constancia. */
  private async exigirRetencionConfirmada(pedido: CompensacionPorRegistrar, documentos: DocumentoPorCobrar[]) {
    if (pedido.confirmoSinRetencionPorCobrar) return;
    const { retenciones } = this.dependencias;
    if (!(await retenciones.clienteRetiene(pedido.clienteId))) return;
    const facturas = documentos.filter(
      (documento) => documento.origen !== 'saldo_inicial' && claseDeReciboDe(documento) === 'cobro',
    );
    const conRetencion = await retenciones.cargosConRetencion(facturas.map(({ id }) => id));
    const sinRetencion = facturas.filter(({ id }) => !conRetencion.has(id));
    if (sinRetencion.length > 0) throw new RetencionPorConfirmarAlCobrar(sinRetencion.map(etiquetaDe));
  }
}
