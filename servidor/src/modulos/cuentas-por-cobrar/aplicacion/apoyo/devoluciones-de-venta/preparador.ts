import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { PagoPorAnular } from '../../../dominio/anulacion-de-venta.js';
import { planearDevolucion, type FilaPorDevolver, type LineaVendida } from '../../../dominio/devolucion-de-venta.js';
import { DevolucionDeVentaInvalida } from '../../../dominio/errores-de-devolucion-de-venta.js';
import type { DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import type { Turno } from '../../../dominio/turno.js';
import { exigirDevolvible } from '../../../dominio/venta-por-devolver.js';
import type { SolicitudDeDevolucionDeVenta } from '../../dto/devolucion-de-venta.dto.js';
import type { VentaPorDevolver } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import type { MedioDeCaja } from '../../puertos/puertos-de-movimientos.js';
import { SalidaPorDevolucion } from '../devoluciones-de-caja/salida-por-devolucion.js';
import type { DependenciasDeDevolverVenta } from './dependencias.js';
import { salidaPorBancos, type MedioDeBancosDeLaDevolucion } from './salida-por-bancos.js';
import { exigirDatosDeLaEntrega, repartirElDinero, type RepartoDelDinero } from './reparto-del-dinero.js';

/** Todo lo que se sabe de la devolución antes de escribir nada. */
export interface PlanDeDevolucion {
  venta: VentaPorDevolver;
  vendidas: LineaVendida[];
  filas: FilaPorDevolver[];
  totalCentavos: number;
  cargo: DocumentoPorCobrar | null;
  turno: Turno | null;
  pagos: PagoPorAnular[];
  reparto: RepartoDelDinero;
  /** Con qué se entrega el dinero; nulo si no se entrega nada. */
  medio: MedioDeCaja | null;
  /** Si sale por Bancos, cómo. */
  porBancos: MedioDeBancosDeLaDevolucion | null;
}

/** Con factura la nota es obligatoria; sin factura no hay nota que anotar. */
function exigirNotaSegunLaClase({ clase }: VentaPorDevolver, { nota }: SolicitudDeDevolucionDeVenta): void {
  if (clase === 'formal' && !nota) {
    throw new DevolucionDeVentaInvalida('La venta tiene factura: emita la nota y anótela aquí.');
  }
  if (clase === 'control' && nota) {
    throw new DevolucionDeVentaInvalida('Una venta sin factura no lleva nota.');
  }
}

function exigirTotalDeLaNota({ nota }: SolicitudDeDevolucionDeVenta, totalCentavos: number): void {
  if (!nota || aCentavos(nota.total) === totalCentavos) return;
  throw new DevolucionDeVentaInvalida(
    `La nota debe ser por lo que vuelve: Q${deCentavos(totalCentavos)}, no Q${nota.total}.`,
  );
}

/** Toma los candados en el orden del módulo (venta, cargo, turno) y calcula lo que pasará. */
export class PreparadorDeLaDevolucion {
  private readonly salida: SalidaPorDevolucion;

  constructor(private readonly dependencias: DependenciasDeDevolverVenta) {
    this.salida = new SalidaPorDevolucion(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado, VentaNoSeDevuelve, DevolucionDeVentaInvalida, CantidadMayorQueLoPorDevolver,
   * FaltaElRepartoPorLote, FaltaElegirElDestinoDelSobrante, ElChequeAunNoSeConfirma, RequiereCuentasPorCobrar o
   * TurnoDeDevolucionRequerido.
   */
  async preparar(solicitud: SolicitudDeDevolucionDeVenta, operador: Operador): Promise<PlanDeDevolucion> {
    const venta = await this.ventaDevolvible(solicitud.ventaId);
    exigirNotaSegunLaClase(venta, solicitud);
    const cargo = await this.cargoDe(venta);
    const conTurno = venta.claseDeCaja === 'con_turno';
    const turno = conTurno ? await this.salida.turnoDeLaCaja(venta.cajaId) : null;
    const vendidas = await this.dependencias.devolucionesDeVenta.lineasVendidas(venta.id);
    const filas = planearDevolucion(vendidas, solicitud.lineas);
    const totalCentavos = filas.reduce((suma, fila) => suma + fila.montoCentavos, 0);
    if (totalCentavos <= 0) throw new DevolucionDeVentaInvalida('Lo que vuelve no llega a un centavo.');
    exigirTotalDeLaNota(solicitud, totalCentavos);
    const pagos = await this.dependencias.ventas.pagosPorAnular(venta.id);
    const reparto = await this.repartir(solicitud, { venta, cargo, totalCentavos, pagos });
    const { medio, porBancos } = await this.entregaDe({ solicitud, operador, venta, reparto });
    const plan = { venta, vendidas, filas, totalCentavos, cargo, turno, pagos, reparto, medio, porBancos };
    this.exigirDeDondeSale(plan);
    return plan;
  }

  private async ventaDevolvible(ventaId: string): Promise<VentaPorDevolver> {
    const { devolucionesDeVenta, ventas } = this.dependencias;
    const venta = await devolucionesDeVenta.bloquearVenta(ventaId);
    if (!venta) throw new RecursoNoEncontrado('La venta');
    exigirDevolvible(venta, await ventas.estaRegularizada(ventaId));
    return venta;
  }

  private async cargoDe({ cargoId }: VentaPorDevolver): Promise<DocumentoPorCobrar | null> {
    if (!cargoId) return null;
    const cargo = await this.dependencias.documentos.buscarPorId(cargoId, true);
    return cargo?.estado === 'vigente' ? cargo : null;
  }

  private async repartir(
    solicitud: SolicitudDeDevolucionDeVenta,
    de: Pick<PlanDeDevolucion, 'venta' | 'cargo' | 'totalCentavos' | 'pagos'>,
  ): Promise<RepartoDelDinero> {
    const { consultasDeDocumentos, paraVender } = this.dependencias;
    const { venta, cargo, totalCentavos, pagos } = de;
    const saldo = cargo ? (await consultasDeDocumentos.buscar(cargo.id))?.saldoCentavos : 0;
    const conCartera = (await paraVender.funciones())?.cartera ?? false;
    const situacion = { venta, totalCentavos, pagos, conCartera, deudaCentavos: saldo ?? 0 };
    return repartirElDinero(situacion, solicitud);
  }

  /** Con qué se entrega, si se entrega algo, y si eso mueve Bancos. */
  private async entregaDe({
    solicitud,
    operador,
    venta,
    reparto: { entregadoCentavos },
  }: {
    solicitud: SolicitudDeDevolucionDeVenta;
    operador: Operador;
    venta: VentaPorDevolver;
    reparto: RepartoDelDinero;
  }): Promise<Pick<PlanDeDevolucion, 'medio' | 'porBancos'>> {
    if (entregadoCentavos <= 0) return { medio: null, porBancos: null };
    const medio = solicitud.medioId ? await this.dependencias.catalogo.medio(solicitud.medioId) : null;
    if (!medio?.activo) throw new DevolucionDeVentaInvalida('Escoja con qué medio se entrega el dinero.');
    const { bancos, paraVender } = this.dependencias;
    const bancosActivo = await bancos.estaActivo(operador);
    const conCartera = (await paraVender.funciones())?.cartera ?? false;
    const porBancos = salidaPorBancos(solicitud, { venta, medio, bancosActivo, conCartera });
    exigirDatosDeLaEntrega(solicitud, medio.clase === 'efectivo' || porBancos !== null);
    return { medio, porBancos };
  }

  /** De una venta de turno, el dinero sale de esa caja, con un turno abierto hoy. @throws TurnoDeDevolucionRequerido */
  private exigirDeDondeSale({ venta, turno, medio }: PlanDeDevolucion): void {
    if (medio && venta.claseDeCaja === 'con_turno') this.salida.exigirTurno(turno);
  }
}
