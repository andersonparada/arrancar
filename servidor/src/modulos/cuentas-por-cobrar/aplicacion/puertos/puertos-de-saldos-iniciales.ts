import type { AnticipoDe } from '../../dominio/saldos-iniciales/anticipo-del-saldo-inicial.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { NumeroAsignado } from '../../../core/compartido/aplicacion/correlativos.js';
import type {
  DocumentoInicial,
  SaldoAFavorInicial,
  TipoDeSaldoInicial,
} from '../../dominio/saldos-iniciales/saldo-inicial.js';
import type { SumasDelCliente, TurnosAbiertos } from '../../dominio/saldos-iniciales/revision-de-cierre.js';
import type { ClaseDeRecibo } from '../../dominio/cobros/clases-de-recibo.js';

/** Lo primero que impide mover la fecha de inicio. */
export interface LoQueImpideElCambio {
  fecha: string;
  /** Entre lo que lo impide hay una venta: se puede salir anulándola. */
  incluyeVentas: boolean;
}

export interface EstadoDeLaCarga {
  /** `AAAA-MM-DD`, o `null` si la empresa todavía no la registró. */
  fechaDeInicio: string | null;
  cerrada: boolean;
}

export interface CargaInicial {
  /** La carga de la empresa, con bloqueo compartido: no se cierra mientras se escribe. */
  obtener(operador: Operador): Promise<EstadoDeLaCarga>;
}

/** Un saldo inicial como se lee: un documento de la cartera o un saldo a favor (cobro). Dinero en centavos. */
export interface FilaDeSaldoInicial {
  id: string;
  tipo: TipoDeSaldoInicial;
  clienteId: string;
  clienteNombre: string;
  serie: string | null;
  numero: string | null;
  referencia: string | null;
  fechaEmision: string;
  vencimiento: string | null;
  totalCentavos: number;
  saldoAlInicioCentavos: number;
  /** Lo que queda hoy: de un cargo, por cobrar; de un abono o saldo a favor, sin usar. */
  saldoActualCentavos: number;
  contrasenaDelCliente: string | null;
  fechaDeContrasena: string | null;
  fechaProbableDePago: string | null;
  claseDelSaldoAFavor: ClaseDeRecibo | null;
  /** `null` en los documentos; en un saldo a favor, «ninguno» si no es anticipo. */
  anticipoDe: AnticipoDe | null;
  fechaPactadaDePrestacion: string | null;
  autorizacionDelAnticipo: string | null;
  serieDelAnticipo: string | null;
  numeroDelAnticipo: string | null;
}

export interface SaldoAFavorPorGuardar extends SaldoAFavorInicial {
  id: string;
  numero: NumeroAsignado;
}

export interface AnulacionDeSaldoInicial {
  anuladoPor: string;
  motivo: string;
}

export interface RepositorioDeSaldosIniciales {
  /** @returns el id del documento. */
  agregarDocumento(documento: DocumentoInicial): Promise<string>;
  agregarSaldoAFavor(saldo: SaldoAFavorPorGuardar): Promise<void>;
  existeDocumento(documento: Pick<DocumentoInicial, 'clienteId' | 'tipo' | 'serie' | 'numero'>): Promise<boolean>;
  /** Los vigentes, del más reciente al más antiguo. */
  listar(filtro: { clienteId?: string | undefined }): Promise<FilaDeSaldoInicial[]>;
  buscar(id: string): Promise<FilaDeSaldoInicial | null>;
  /** El vigente con la fila bloqueada para este caso de uso. */
  bloquear(id: string): Promise<FilaDeSaldoInicial | null>;
  tieneMovimientos(id: string): Promise<boolean>;
  /** Lo anula sin borrarlo; no cuenta a ninguna fecha, porque nunca debió existir. */
  anular(saldo: Pick<FilaDeSaldoInicial, 'id' | 'tipo'>, anulacion: AnulacionDeSaldoInicial): Promise<void>;
}

export interface ConsultasDeLaCarga {
  sumasPorCliente(): Promise<SumasDelCliente[]>;
  /** Cargos de saldo inicial con vencimiento anterior a la fecha y todavía con saldo. */
  vencidosAntesDe(fecha: string): Promise<{ cantidad: number; montoCentavos: number }>;
  turnosAbiertos(antesDe: string): Promise<TurnosAbiertos>;
  /** La del primer movimiento que impide poner esa fecha de inicio (`null` si ninguno). */
  primerMovimientoAntesDe(fechaDeInicio: string): Promise<LoQueImpideElCambio | null>;
  /** Cuántas ventas fiadas anteriores a la fecha de inicio ya estaban pagadas el día anterior. */
  ventasPagadasAntesDe(fechaDeInicio: string): Promise<number>;
  /** Cuántos saldos iniciales vigentes tienen fecha igual o posterior. */
  saldosDesde(fecha: string): Promise<number>;
}
