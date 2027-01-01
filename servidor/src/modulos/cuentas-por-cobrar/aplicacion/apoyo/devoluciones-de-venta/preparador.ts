import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { PagoPorAnular } from '../../../dominio/anulacion-de-venta.js';
import { planearDevolucion, type FilaPorDevolver, type LineaVendida } from '../../../dominio/devolucion-de-venta.js';
import { DevolucionDeVentaInvalida } from '../../../dominio/errores-de-devolucion-de-venta.js';
import { conElIvaQueRebaja } from '../../../dominio/iva-de-la-devolucion.js';
import { NotaLaPideElSistema } from '../../../dominio/camino-de-devolucion.js';
import type { DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import type { Turno } from '../../../dominio/turno.js';
import { exigirDeudaSinPerdones, exigirDevolvible } from '../../../dominio/venta-por-devolver.js';
import type { SolicitudDeDevolucionDeVenta } from '../../dto/devolucion-de-venta.dto.js';
import type { VentaPorDevolver } from '../../puertos/puertos-de-devoluciones-de-venta.js';
import type { MedioDeCaja } from '../../puertos/puertos-de-movimientos.js';
import { SalidaPorDevolucion } from '../devoluciones-de-caja/salida-por-devolucion.js';
import type { DependenciasDeDevolverVenta } from './dependencias.js';
import { deudaSinLaNota, type NotaRegistrada } from './deuda-sin-la-nota.js';
import { loCobradoDeLaVenta } from './lo-cobrado.js';
import { salidaPorBancos, type MedioDeBancosDeLaDevolucion } from './salida-por-bancos.js';
import {
  exigirDatosDeLaEntrega,
  pagadaConCheque,
  repartirElDinero,
  type RepartoDelDinero,
  type SituacionDelDinero,
} from './reparto-del-dinero.js';
import { regularizacionDe } from './regularizacion.js';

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
  /** Sin nota: ni el libro ni el IVA bajan. */
  porRegularizar: boolean;
}

export interface OpcionesDePreparacion {
  /** La venta la facturó el certificador: la nota no se escribe. */
  delCertificador?: boolean;
  /** Vencido el plazo a consumidor final: sin nota, el libro no baja. */
  porRegularizar?: boolean;
  /** A nombre de quién queda el saldo de una venta sin ficha. */
  clienteDelSaldo?: { id: string; nombre: string } | null;
  /** La nota ya certificada de una devolución que se termina: cuánto era y cuánto bajó de la deuda. */
  notaRegistrada?: NotaRegistrada;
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
  async preparar(
    solicitud: SolicitudDeDevolucionDeVenta,
    operador: Operador,
    opciones: OpcionesDePreparacion = {},
  ): Promise<PlanDeDevolucion> {
    const venta = await this.ventaDevolvible(solicitud.ventaId, opciones);
    if (!opciones.delCertificador) exigirNotaSegunLaClase(venta, solicitud);
    const cargo = await this.cargoDe(venta);
    const funciones = await this.funcionesPara(venta);
    const turno = funciones.deTurno ? await this.salida.turnoDeLaCaja(venta.cajaId) : null;
    const vendidas = await this.dependencias.devolucionesDeVenta.lineasVendidas(venta.id);
    const filas = await this.filasDe(venta, vendidas, solicitud);
    const totalCentavos = filas.reduce((suma, fila) => suma + fila.montoCentavos, 0);
    if (totalCentavos <= 0) throw new DevolucionDeVentaInvalida('Lo que vuelve no llega a un centavo.');
    exigirTotalDeLaNota(solicitud, totalCentavos);
    const pagos = await this.dependencias.ventas.pagosPorAnular(venta.id);
    const dinero = await this.repartir(solicitud, { venta, cargo, totalCentavos, pagos, ...funciones }, opciones);
    const { reparto, retenidoCentavos } = dinero;
    const entrega = { solicitud, operador, venta, reparto, ...funciones };
    const { medio, porBancos } = await this.entregaDe(entrega);
    // Con la caja encendida, lo de una venta de turno sale de esa caja, con un turno abierto hoy.
    if (medio && funciones.deTurno) this.salida.exigirTurno(turno);
    const porRegularizar = opciones.porRegularizar ?? false;
    const plan = { venta, vendidas, filas, totalCentavos, cargo, turno, pagos };
    return { ...plan, reparto, retenidoCentavos, medio, porBancos, porRegularizar };
  }

  /** Lo que vuelve y, sin factura en el régimen general, el IVA que cada fila rebaja. */
  private async filasDe(
    venta: VentaPorDevolver,
    vendidas: LineaVendida[],
    { lineas }: SolicitudDeDevolucionDeVenta,
  ): Promise<FilaPorDevolver[]> {
    const filas = planearDevolucion(vendidas, lineas);
    if (venta.clase !== 'control' || !venta.inscrita || venta.regimenIva !== 'general') return filas;
    const previas = await this.dependencias.devolucionesDeVenta.filasYaDevueltas(venta.id);
    return conElIvaQueRebaja(vendidas, previas, filas);
  }

  /** Con la caja apagada no hay turno que abrir: lo de una venta de turno sale del dinero guardado. */
  private async funcionesPara({ claseDeCaja }: VentaPorDevolver) {
    const funciones = await this.dependencias.paraVender.funciones();
    return {
      conCartera: funciones?.cartera ?? false,
      deTurno: claseDeCaja === 'con_turno' && (funciones?.caja ?? false),
    };
  }

  private async ventaDevolvible(ventaId: string, opciones: OpcionesDePreparacion): Promise<VentaPorDevolver> {
    const { devolucionesDeVenta, ventas } = this.dependencias;
    const venta = await devolucionesDeVenta.bloquearVenta(ventaId);
    if (!venta) throw new RecursoNoEncontrado('La venta');
    const { delCertificador, clienteDelSaldo } = opciones;
    if (!delCertificador && venta.estadoFiscal === 'certificado') throw new NotaLaPideElSistema();
    exigirDevolvible(venta, await regularizacionDe(ventas, ventaId), delCertificador);
    // Solo llega si la venta no tiene cliente o su ficha es genérica.
    if (!clienteDelSaldo) return venta;
    return { ...venta, clienteId: clienteDelSaldo.id, nombreDelCliente: clienteDelSaldo.nombre };
  }

  private async cargoDe({ cargoId }: VentaPorDevolver): Promise<DocumentoPorCobrar | null> {
    if (!cargoId) return null;
    const cargo = await this.dependencias.documentos.buscarPorId(cargoId, true);
    return cargo?.estado === 'vigente' ? cargo : null;
  }

  private async repartir(
    solicitud: SolicitudDeDevolucionDeVenta,
    de: Pick<PlanDeDevolucion, 'venta' | 'cargo' | 'totalCentavos' | 'pagos'> & FuncionesDelReparto,
    { porRegularizar, notaRegistrada }: OpcionesDePreparacion,
  ): Promise<{ reparto: RepartoDelDinero; retenidoCentavos: number }> {
    const { venta, cargo, totalCentavos, pagos, conCartera, deTurno } = de;
    const { saldo, deuda } = await this.deudaDe(cargo, notaRegistrada);
    const cobrado = await loCobradoDeLaVenta(this.dependencias.devolucionesDeVenta, { venta, deuda, pagos });
    const conCheque = pagadaConCheque(pagos, deuda?.bajas ?? null);
    const marcadoCentavos = cargo ? await this.dependencias.saldoMarcado.marcadoDeLaVenta(venta.id) : 0;
    const situacion = { venta, totalCentavos, conCheque, conCartera, deTurno, deudaCentavos: saldo, cobrado };
    const reparto = repartirElDinero({ ...situacion, marcadoCentavos, porRegularizar }, solicitud);
    return { reparto, retenidoCentavos: cobrado.retenidoCentavos };
  }

  /** Con el cargo ya bloqueado: nadie lo castiga ni le perdona nada mientras se reparte. */
  private async deudaDe(cargo: DocumentoPorCobrar | null, nota: NotaRegistrada | undefined) {
    if (!cargo) return { saldo: 0, deuda: null };
    const { consultasDeDocumentos, devolucionesDeVenta } = this.dependencias;
    const bajas = await devolucionesDeVenta.bajasDeLaDeuda(cargo.id);
    exigirDeudaSinPerdones(bajas);
    const actual = (await consultasDeDocumentos.buscar(cargo.id))?.saldoCentavos ?? 0;
    const deuda = deudaSinLaNota(actual, bajas, nota);
    return { saldo: deuda.saldoCentavos, deuda };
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
