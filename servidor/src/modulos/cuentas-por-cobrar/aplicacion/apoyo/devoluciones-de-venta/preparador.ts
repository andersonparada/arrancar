import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { PagoPorAnular } from '../../../dominio/anulacion-de-venta.js';
import { planearDevolucion, type FilaPorDevolver, type LineaVendida } from '../../../dominio/devolucion-de-venta.js';
import { DevolucionDeVentaInvalida } from '../../../dominio/errores-de-devolucion-de-venta.js';
import type { DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import type { Turno } from '../../../dominio/turno.js';
import { exigirDeudaSinPerdones, exigirDevolvible } from '../../../dominio/venta-por-devolver.js';
import type { SolicitudDeDevolucionDeVenta } from '../../dto/devolucion-de-venta.dto.js';
import type { VentaPorDevolver } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import type { MedioDeCaja } from '../../puertos/puertos-de-movimientos.js';
import { SalidaPorDevolucion } from '../devoluciones-de-caja/salida-por-devolucion.js';
import type { DependenciasDeDevolverVenta } from './dependencias.js';
import { loCobradoDeLaVenta } from './lo-cobrado.js';
import { salidaPorBancos, type MedioDeBancosDeLaDevolucion } from './salida-por-bancos.js';
import {
  exigirDatosDeLaEntrega,
  pagadaConCheque,
  repartirElDinero,
  type RepartoDelDinero,
  type SituacionDelDinero,
} from './reparto-del-dinero.js';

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
  /** Lo que el cliente retuvo de la venta, para avisarlo. */
  retenidoCentavos: number;
  /** Con qué se entrega el dinero; nulo si no se entrega nada. */
  medio: MedioDeCaja | null;
  /** Si sale por Bancos, cómo. */
  porBancos: MedioDeBancosDeLaDevolucion | null;
}

type FuncionesDelReparto = Pick<SituacionDelDinero, 'conCartera' | 'deTurno'>;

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
    const funciones = await this.funcionesPara(venta);
    const turno = funciones.deTurno ? await this.salida.turnoDeLaCaja(venta.cajaId) : null;
    const vendidas = await this.dependencias.devolucionesDeVenta.lineasVendidas(venta.id);
    const filas = planearDevolucion(vendidas, solicitud.lineas);
    const totalCentavos = filas.reduce((suma, fila) => suma + fila.montoCentavos, 0);
    if (totalCentavos <= 0) throw new DevolucionDeVentaInvalida('Lo que vuelve no llega a un centavo.');
    exigirTotalDeLaNota(solicitud, totalCentavos);
    const pagos = await this.dependencias.ventas.pagosPorAnular(venta.id);
    const dinero = await this.repartir(solicitud, { venta, cargo, totalCentavos, pagos, ...funciones });
    const { reparto, retenidoCentavos } = dinero;
    const entrega = { solicitud, operador, venta, reparto, ...funciones };
    const { medio, porBancos } = await this.entregaDe(entrega);
    // Con la caja encendida, lo de una venta de turno sale de esa caja, con un turno abierto hoy.
    if (medio && funciones.deTurno) this.salida.exigirTurno(turno);
    return { venta, vendidas, filas, totalCentavos, cargo, turno, pagos, reparto, retenidoCentavos, medio, porBancos };
  }

  /** Con la caja apagada no hay turno que abrir: lo de una venta de turno sale del dinero guardado. */
  private async funcionesPara({ claseDeCaja }: VentaPorDevolver) {
    const funciones = await this.dependencias.paraVender.funciones();
    return {
      conCartera: funciones?.cartera ?? false,
      deTurno: claseDeCaja === 'con_turno' && (funciones?.caja ?? false),
    };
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
    de: Pick<PlanDeDevolucion, 'venta' | 'cargo' | 'totalCentavos' | 'pagos'> & FuncionesDelReparto,
  ): Promise<{ reparto: RepartoDelDinero; retenidoCentavos: number }> {
    const { consultasDeDocumentos, devolucionesDeVenta } = this.dependencias;
    const { venta, cargo, totalCentavos, pagos, conCartera, deTurno } = de;
    // Con el cargo ya bloqueado: nadie lo castiga ni le perdona nada mientras se reparte.
    const bajas = cargo ? await devolucionesDeVenta.bajasDeLaDeuda(cargo.id) : null;
    if (bajas) exigirDeudaSinPerdones(bajas);
    const saldo = cargo ? ((await consultasDeDocumentos.buscar(cargo.id))?.saldoCentavos ?? 0) : 0;
    const deuda = bajas && { saldoCentavos: saldo, bajas };
    const cobrado = await loCobradoDeLaVenta(devolucionesDeVenta, { venta, deuda, pagos });
    const conCheque = pagadaConCheque(pagos, bajas);
    const situacion = { venta, totalCentavos, conCheque, conCartera, deTurno, deudaCentavos: saldo, cobrado };
    return { reparto: repartirElDinero(situacion, solicitud), retenidoCentavos: cobrado.retenidoCentavos };
  }

  /** Con qué se entrega, si se entrega algo, y si eso mueve Bancos. */
  private async entregaDe({
    solicitud,
    operador,
    venta,
    reparto: { entregadoCentavos },
    conCartera,
    deTurno,
  }: FuncionesDelReparto & {
    solicitud: SolicitudDeDevolucionDeVenta;
    operador: Operador;
    venta: VentaPorDevolver;
    reparto: RepartoDelDinero;
  }): Promise<Pick<PlanDeDevolucion, 'medio' | 'porBancos'>> {
    if (entregadoCentavos <= 0) return { medio: null, porBancos: null };
    const medio = solicitud.medioId ? await this.dependencias.catalogo.medio(solicitud.medioId) : null;
    if (!medio?.activo) throw new DevolucionDeVentaInvalida('Escoja con qué medio se entrega el dinero.');
    const bancosActivo = await this.dependencias.bancos.estaActivo(operador);
    const porBancos = salidaPorBancos(solicitud, { venta, medio, bancosActivo, conCartera, deTurno });
    exigirDatosDeLaEntrega(solicitud, medio.clase === 'efectivo' || porBancos !== null);
    return { medio, porBancos };
  }
}
