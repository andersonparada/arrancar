import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  Arqueo,
  ArqueoSolicitado,
  CatalogosDeLaCaja,
  AutorizacionConcedida,
  AutorizacionSolicitada,
  Caja,
  Confirmacion,
  ConfirmacionDeDeposito,
  Movimiento,
  MovimientoSolicitado,
  NotaDeBancosCandidata,
  ResumenDelTurno,
  Turno,
} from './tipos-de-caja';

const RUTA = '/cuentas-por-cobrar';

/** La caja de Ventas y cobros: turnos, movimientos, arqueos, cierre y autorizaciones de una segunda persona. */
export class ApiCaja {
  constructor(private readonly http: ClienteHttp) {}

  cajas() {
    return this.http.obtener<Caja[]>(`${RUTA}/cajas`);
  }

  turnos(filtro: { cajaId?: string; estado?: 'abierto' | 'cerrado' }) {
    return this.http.obtener<Turno[]>(`${RUTA}/turnos`, filtro);
  }

  resumen(turnoId: string) {
    return this.http.obtener<ResumenDelTurno>(`${RUTA}/turnos/${turnoId}/resumen`);
  }

  cerrar(turnoId: string) {
    return this.http.crear<Turno>(`${RUTA}/turnos/${turnoId}/cerrar`);
  }

  reabrir(turnoId: string, motivo: string) {
    return this.http.crear<Turno>(`${RUTA}/turnos/${turnoId}/reabrir`, { motivo });
  }

  arqueos(turnoId: string) {
    return this.http.obtener<Arqueo[]>(`${RUTA}/arqueos`, { turnoId });
  }

  registrarArqueo(turnoId: string, datos: ArqueoSolicitado) {
    return this.http.crear<Arqueo>(`${RUTA}/turnos/${turnoId}/arqueos`, datos);
  }

  anularArqueo(arqueoId: string, motivo: string, autorizacionId: string | null) {
    return this.http.crear<void>(`${RUTA}/arqueos/${arqueoId}/anular`, { motivo, autorizacionId });
  }

  movimientos(filtro: { turnoId?: string; confirmacion?: Confirmacion }) {
    return this.http.obtener<Movimiento[]>(`${RUTA}/movimientos`, filtro);
  }

  registrarMovimiento(datos: MovimientoSolicitado) {
    return this.http.crear<Movimiento>(`${RUTA}/movimientos`, datos);
  }

  anularMovimiento(id: string, motivo: string) {
    return this.http.crear<void>(`${RUTA}/movimientos/${id}/anular`, { motivo });
  }

  confirmarMovimiento(id: string, turnoDestinoId: string | null) {
    return this.http.crear<Movimiento>(`${RUTA}/movimientos/${id}/confirmar`, { turnoDestinoId });
  }

  /** Confirma un depósito con Bancos: registra la nota en la cuenta o liga la que ya existe. */
  confirmarDeposito(id: string, confirmacion: ConfirmacionDeDeposito) {
    return this.http.crear<Movimiento>(`${RUTA}/movimientos/${id}/confirmar`, confirmacion);
  }

  /** Las notas de crédito de Bancos que se pueden ligar a un depósito en tránsito. */
  notasParaConfirmar(id: string) {
    return this.http.obtener<NotaDeBancosCandidata[]>(`${RUTA}/movimientos/${id}/notas-para-confirmar`);
  }

  rechazarMovimiento(id: string, turnoDestinoId: string | null = null) {
    return this.http.crear<unknown>(
      `${RUTA}/movimientos/${id}/rechazar`,
      turnoDestinoId ? { turnoDestinoId } : undefined,
    );
  }

  subirComprobante(archivo: File) {
    return this.http.subir<{ archivoId: string }>(`${RUTA}/movimientos/comprobantes`, archivo);
  }

  /** Pide la autorización de otra persona con su usuario y contraseña; no abre su sesión. */
  autorizar(datos: AutorizacionSolicitada) {
    return this.http.crear<AutorizacionConcedida>(`${RUTA}/autorizaciones`, datos);
  }

  /** Medios de pago y conceptos activos, para quien opera la caja (sin el permiso de cada catálogo). */
  catalogos() {
    return this.http.obtener<CatalogosDeLaCaja>(`${RUTA}/caja/catalogos`);
  }
}

export const apiCaja = new ApiCaja(clienteHttp);
