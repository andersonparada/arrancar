import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type { ParteDeApertura } from './tipos-de-saldos-iniciales';

/** Una línea del reparto por concepto de un movimiento (CP4). */
export interface LineaDeDesglose {
  conceptoId: string;
  concepto: string;
  monto: string;
}

/** En qué caso está el documento que generó el movimiento (liga `origen`); el contrato está en el servidor. */
export type CasoDeOrigen =
  | 'pago_cobrado'
  | 'retiro_cobrado'
  | 'retiro_cobrado_liquidado'
  | 'anticipo_cobrado'
  | 'anticipo_cobrado_liquidado'
  | 'anticipo_con_gastos'
  | 'anticipo_liquidado'
  | 'fondo_no_asignado'
  | 'fondo_cerrado'
  | 'fondo_disminucion'
  | 'fondo_apertura_cobrada'
  | 'fondo_aumento_cobrado'
  | 'fondo_usado'
  | 'fondo_aumento_sin_saldo'
  | 'reposicion_cobrada'
  | 'reposicion_sin_efectivo'
  | 'deposito_de_caja'
  | 'pago_sustituto'
  | 'retiro_de_planilla_liquidado'
  | 'revisar_en_planilla';

/** Lo que un módulo dice de un movimiento que tiene ligado; con ello la pantalla explica por qué no se cambia. */
export interface LigaDeMovimiento {
  modulo: string;
  /** `origen`: el módulo que generó el movimiento; este se anula desde allí. */
  clase: 'pagos' | 'cobros' | 'costos' | 'origen';
  /** `cobrado` (solo en `origen`): ya está marcado en una conciliación y el módulo no lo anula. */
  situacion: 'vigente' | 'vigente_en_parte' | 'rechazada' | 'anulada' | 'cobrado';
  /** Solo en `origen`; sin él, se anula desde el módulo. */
  caso?: CasoDeOrigen;
  /** Con el número como se escribe en su módulo; vacío en costos, en `origen` y en lo ya anulado. */
  documentos: { id: string; numero: string }[];
}

/** Movimiento tal como lo manda el servidor: una nota, un saldo inicial o un cheque. */
export interface Movimiento {
  id: string;
  cuentaBancariaId: string;
  tipo: 'credito' | 'debito' | 'cheque';
  fecha: string;
  /** En la moneda de su cuenta. */
  monto: string;
  /** La moneda de su cuenta y lo guardado al registrarlo: el tipo (quetzales por unidad) y el equivalente en quetzales. */
  moneda: string;
  tipoDeCambio: string;
  montoEnQuetzales: string;
  fechaDelTipoDeCambio: string | null;
  saldoInicial: boolean;
  referencia: string | null;
  beneficiario: string | null;
  /** De quién es el dinero (CT-TER-B) y cómo se llama. */
  terceroId: string | null;
  terceroNombre: string | null;
  observaciones: string | null;
  /** Cómo se clasifica el dinero (H3b): el concepto y su nombre. */
  conceptoId: string;
  conceptoNombre: string;
  /** Intereses (H8): el bruto y el ISR retenido de una nota con un concepto que los pide; el `monto` es el neto. */
  interesBruto: string | null;
  isrRetenido: string | null;
  /** En una cuenta en moneda extranjera (U-8): el ISR en quetzales de la constancia del banco. */
  isrConstanciaEnQuetzales?: string | null;
  cuentaBancariaNombre: string | null;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  /** La transferencia que lo creó, si es una de sus dos notas; si no, `null`. */
  transferenciaId: string | null;
  /** El cheque que lo creó, si es tipo `cheque`; si no, `null`. */
  chequeId: string | null;
  numeroDeCheque: number | null;
  /** El número correlativo interno del comprobante; `null` si no lleva (cheques, saldo inicial, notas de una transferencia). */
  numero: number | null;
  /** El año del número si la empresa reinicia por año; 0 si no. */
  anioDeNumero: number;
  /** El módulo que generó el movimiento y su documento; `null` si nació en Bancos. */
  moduloDeOrigen: string | null;
  documentoDeOrigenId: string | null;
  /** La parte de la carga inicial que es este movimiento; `null` si no es de la carga inicial. */
  parteDeApertura: ParteDeApertura | null;
  /** La conciliación donde quedó marcado; si no, `null`. */
  conciliacionId: string | null;
  /** Cuándo se revirtió (se le creó su inverso); `null` si nunca se revirtió. */
  revertidoEn: string | null;
  motivoDeReversion: string | null;
  /** El movimiento original que revierte, si este es un inverso; si no, `null`. */
  revierteAId: string | null;
  /** Lo que otros módulos tienen ligado a este movimiento; vacío si nada. */
  ligas: LigaDeMovimiento[];
  /** Lo calcula el servidor: si se puede corregir. */
  puedeCorregir: boolean;
  /** Lo calcula el servidor: si se puede anular (crear su inverso). */
  puedeAnular: boolean;
  /** Lo calcula el servidor: si se puede eliminar de verdad (está limpio). */
  puedeEliminar: boolean;
  /** Lo calcula el servidor: si se le puede cambiar solo el concepto (no un inverso, una transferencia ni el saldo inicial). */
  puedeReclasificar: boolean;
  /** Lo calcula el servidor: si se le puede indicar o quitar de quién es. */
  puedeAsignarTercero: boolean;
  /** Nota de débito suelta con el concepto «Pago a proveedores»: Cuentas por pagar puede aplicarla a facturas. */
  /** La clave del módulo para el que la nota está marcada (`cuentas-por-pagar`, `cuentas-por-cobrar`); nulo si no lo está. */
  marcadaParaModulo: string | null;
  /** El reparto por concepto si no es «todo al concepto del movimiento»; vacío si no lo hay. */
  desglose: LineaDeDesglose[];
  /** Lo calcula el servidor: si se puede marcar (estructural; además exige Cuentas por pagar activo). */
  puedeMarcar: boolean;
  puedeDesmarcar: boolean;
}

/** Un mes de conciliación autorizada: año y mes de 1 a 12. */
export interface MesDeConciliacion {
  anio: number;
  mes: number;
}

/** Una fila del reporte, con su saldo corrido (`null` si no eligió una cuenta) y el mes en que se concilió. */
export type FilaDelReporte = Movimiento & { saldo: string | null; conciliadoEn: MesDeConciliacion | null };

/** Lo que falta clasificar (concepto «Sin clasificar»), sin contar los inversos. */
export interface ResumenDeSinClasificar {
  cantidad: number;
  montoDeEntradas: string;
  montoDeSalidas: string;
}

export interface ReporteDeMovimientos {
  saldoAnterior: string | null;
  filas: FilaDelReporte[];
  saldoFinal: string | null;
  sinClasificar: ResumenDeSinClasificar;
}

/** Qué movimientos consultar: de una cuenta y entre dos fechas (incluidas); lo que falte no filtra. */
export interface FiltroDeMovimientos {
  cuentaBancariaId?: string;
  desde?: string;
  hasta?: string;
  conceptoId?: string;
  [clave: string]: string | undefined;
}

const RUTA = '/bancos/movimientos';

/** Movimientos queda de solo lectura: el reporte (con su saldo corrido) y una nota o un saldo inicial por id. */
export class ApiMovimientos {
  constructor(private readonly http: ClienteHttp) {}

  /** Solo exportar (es reporte); lo registrado se captura en Notas, Transferencias y el saldo inicial de la cuenta. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  reporte(filtro: FiltroDeMovimientos = {}) {
    return this.http.obtener<ReporteDeMovimientos>(`${RUTA}/reporte`, filtro);
  }

  obtener(id: string) {
    return this.http.obtener<Movimiento>(`${RUTA}/${id}`);
  }
}

export const apiMovimientos = new ApiMovimientos(clienteHttp);
