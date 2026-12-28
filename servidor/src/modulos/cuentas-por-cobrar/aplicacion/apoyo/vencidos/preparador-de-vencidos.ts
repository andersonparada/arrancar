import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Caja } from '../../../dominio/caja.js';
import { lineasConDescarga, renglonesDeLinea, type LineaPorDescargar } from '../../../dominio/descarga-de-venta.js';
import { CajaSinBodega, LineaNoPendiente, LoteVencido } from '../../../dominio/errores-de-descarga.js';
import { VentaInvalida } from '../../../dominio/errores-de-ventas.js';
import { textoDelMotivo } from '../../../dominio/lotes-vencidos.js';
import type { OperacionConVencidos } from '../../dto/lotes-vencidos.dto.js';
import type { RepositorioDeCajas } from '../../puertos/puertos-de-cajas.js';
import type { ConfiguracionDeControles } from '../../puertos/puertos-de-controles.js';
import type { LecturasDeInventarios } from '../../puertos/puertos-de-descarga.js';
import type { RepositorioDePedidos } from '../../puertos/puertos-de-pedidos.js';
import type { PendientesDeDescarga } from '../../puertos/puertos-de-pendientes.js';
import type { ConsultasParaVender } from '../../puertos/puertos-de-ventas.js';
import { renglonesDeLaPendiente } from '../por-descargar/pedido-de-la-linea.js';
import { calcularLineas } from '../ventas/calculo-de-la-venta.js';
import { cajaParaVender } from '../ventas/caja-de-la-venta.js';
import type { AutorizacionesDeVenta } from '../ventas/autorizaciones-de-venta.js';
import { lineasDeLaEntrega } from '../ventas/lineas-de-la-entrega.js';
import { RevisionDeLotesVencidos, type DetalleDeVencidos } from '../ventas/revision-de-lotes-vencidos.js';

export interface DependenciasDeVencidos {
  cajas: RepositorioDeCajas;
  controles: ConfiguracionDeControles;
  reloj: Reloj;
  paraVender: ConsultasParaVender;
  pedidos: RepositorioDePedidos;
  pendientes: PendientesDeDescarga;
  inventarios: LecturasDeInventarios;
}

/** La salida reducida a lo que hace falta para saber qué hay vencido en ella. */
interface SalidaArmada {
  caja: Caja;
  fecha: string;
  referencia: string;
  clienteId: string | null;
  cliente: string;
  lineas: readonly LineaPorDescargar[];
}

export interface VencidosDeLaOperacion extends Omit<SalidaArmada, 'lineas' | 'caja' | 'fecha'> {
  caja: { id: string; clase: 'directa' | 'con_turno' };
  motivo: string | null;
  detalle: DetalleDeVencidos;
}

type De<Tipo> = Extract<OperacionConVencidos, { tipo: Tipo }>;

/** Lo vencido de una venta, una entrega o una descarga, calculado igual que al gastar la autorización. */
export class PreparadorDeVencidos {
  private readonly revision: RevisionDeLotesVencidos;

  constructor(
    private readonly dependencias: DependenciasDeVencidos,
    autorizaciones: AutorizacionesDeVenta,
  ) {
    this.revision = new RevisionDeLotesVencidos(dependencias.inventarios, autorizaciones);
  }

  /**
   * @throws RecursoNoEncontrado, CajaSinBodega, LineaNoPendiente.
   * @throws LoteVencido si la empresa bloquea, LoteVencidoInsuficiente si no alcanza, VentaInvalida si nada venció.
   */
  async calcular(
    operador: Operador,
    operacion: OperacionConVencidos,
    escribePrecio: boolean,
  ): Promise<VencidosDeLaOperacion> {
    const { caja, fecha, lineas, ...salida } = await this.armar(operador, operacion, escribePrecio);
    const { bodegaId } = caja.instantanea();
    if (!bodegaId) throw new CajaSinBodega();
    const detalle = await this.revision.detalle({ bodegaId, fecha, lineas: lineasConDescarga(lineas) });
    if (!detalle) throw new VentaInvalida('No hay ningún lote vencido que autorizar.');
    if ((await this.dependencias.controles.de(operador)).loteVencido === 'bloquear') {
      const [primero] = detalle.lotes;
      throw new LoteVencido(primero!.producto, primero!);
    }
    const motivo = textoDelMotivo(operacion.motivoDeLoteVencido, operacion.motivoDeLoteVencidoTexto);
    const dondeAutoriza = { id: caja.id.valor, clase: caja.esDirecta ? ('directa' as const) : ('con_turno' as const) };
    return { ...salida, caja: dondeAutoriza, motivo, detalle };
  }

  private armar(operador: Operador, operacion: OperacionConVencidos, escribePrecio: boolean): Promise<SalidaArmada> {
    if (operacion.tipo === 'venta') return this.deLaVenta(operador, operacion, escribePrecio);
    if (operacion.tipo === 'entrega') return this.deLaEntrega(operador, operacion);
    return this.deLaPendiente(operacion);
  }

  private async deLaVenta(operador: Operador, venta: De<'venta'>, escribePrecio: boolean): Promise<SalidaArmada> {
    const { cajas, paraVender, reloj } = this.dependencias;
    const caja = await cajaParaVender(cajas, venta.cajaId);
    const funciones = await paraVender.funciones();
    if (!funciones) throw new RecursoNoEncontrado('La configuración de ventas');
    const pedido = { ...venta, operador, funciones, puedeEscribirPrecio: escribePrecio };
    const { calculo } = await calcularLineas(this.dependencias, pedido);
    const cliente = venta.clienteId ? await paraVender.cliente(venta.clienteId) : null;
    return {
      ...{
        caja,
        lineas: calculo.lineas.flatMap((linea) => renglonesDeLinea(linea)),
        fecha: venta.fecha ?? (await reloj.hoy(operador)),
      },
      ...{ referencia: venta.claveDeIdempotencia, clienteId: venta.clienteId },
      cliente: cliente?.nombre ?? 'Cliente de mostrador',
    };
  }

  private async deLaEntrega(operador: Operador, { ventaId, ...elegidos }: De<'entrega'>): Promise<SalidaArmada> {
    const { pedidos, cajas, reloj } = this.dependencias;
    const pedido = await pedidos.bloquear(ventaId);
    if (!pedido) throw new RecursoNoEncontrado('La venta');
    return {
      caja: await cajaParaVender(cajas, pedido.cajaId),
      fecha: await reloj.hoy(operador),
      ...{ referencia: pedido.id, clienteId: pedido.clienteId, cliente: pedido.nombreDelCliente },
      lineas: lineasDeLaEntrega(pedido, elegidos),
    };
  }

  private async deLaPendiente({ lineaId, lotes }: De<'descarga'>): Promise<SalidaArmada> {
    const linea = await this.dependencias.pendientes.bloquear(lineaId);
    if (!linea) throw new LineaNoPendiente();
    const caja = await this.dependencias.cajas.buscar(Identificador.desde<'Caja'>(linea.cajaId));
    return {
      ...{ caja: caja!, fecha: linea.fechaDeDescarga, referencia: linea.lineaId },
      ...{ clienteId: linea.clienteId, cliente: linea.nombreDelCliente },
      lineas: renglonesDeLaPendiente(linea, lotes),
    };
  }
}
