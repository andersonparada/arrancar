import type { LigaDeMovimiento } from '../../../core/contratos/bancos-movimientos-ligados.contratos.js';
import type { ParteDeApertura } from '../../dominio/partes-de-apertura.js';

/**
 * De dónde salió el cheque: `apertura` (carga inicial, en circulación al corte), `suelto` (emitido desde Bancos) o la
 * clave del módulo que lo emitió con guiones bajos (`cuentas_por_pagar`, `planilla`, `caja_chica`…).
 */
export type OrigenDeCheque = string;

/** Un cheque emitido que el banco no ha cobrado y ya pasó el plazo de vencimiento. */
export interface ChequeEnCirculacionDto {
  chequeId: string;
  movimientoId: string;
  cuentaBancariaId: string;
  cuentaBancariaNombre: string;
  serie: string | null;
  numero: number;
  fecha: string;
  diasDeAntiguedad: number;
  beneficiario: string | null;
  /** En la moneda de su cuenta. */
  monto: string;
  moneda: string;
  /** El equivalente en quetzales que guardó el cheque al emitirse (igual a `monto` en quetzales). */
  montoEnQuetzales: string;
  /** Si el mes del cheque ya está conciliado (autorizado): anularlo obliga a crear una nota inversa. */
  mesConciliado: boolean;
  origen: OrigenDeCheque;
  /** El módulo que emitió el cheque (o que lo ligó), como en los movimientos; `null` si es de Bancos. */
  moduloDeOrigen: string | null;
  /** La parte de la carga inicial que es (cheque en circulación al corte); `null` si se emitió en Arrancar. */
  parteDeApertura: ParteDeApertura | null;
  /** `false` si otro módulo rechazaría anularlo: no entra en la anulación en lote. */
  puedeAnular: boolean;
  /** Con qué lo tiene ligado otro módulo: la pantalla explica con ello por qué no se anula aquí. */
  ligas: readonly LigaDeMovimiento[];
}

export interface TotalDeChequesDeUnaMonedaDto {
  moneda: string;
  cantidad: number;
  monto: string;
}

export interface ReporteDeChequesCaducosDto {
  /** Los meses de antigüedad con que se armó el reporte (el filtro o la variable de la empresa). */
  mesesDeAntiguedad: number;
  /** Los cheques con fecha anterior a esta son los que aparecen. */
  fechaDeCorte: string;
  totalDeCheques: number;
  /** La suma de los equivalentes en quetzales: nunca se suman monedas distintas. */
  montoTotal: string;
  /** Cantidad y monto de cada moneda (en esa moneda), quetzales primero. */
  porMoneda: TotalDeChequesDeUnaMonedaDto[];
  /** Del más antiguo al más reciente. */
  cheques: ChequeEnCirculacionDto[];
}

/** Lo que el usuario puede acotar; sin `meses`, manda la variable `bancos.cheques.meses_de_vencimiento`. */
export interface FiltroDeChequesCaducos {
  cuentaBancariaId?: string;
  beneficiario?: string;
  meses?: number;
}
