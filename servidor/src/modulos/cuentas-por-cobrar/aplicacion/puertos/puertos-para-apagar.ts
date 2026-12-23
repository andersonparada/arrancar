import type { SaldosDeLaCartera } from '../../dominio/errores-de-funciones.js';

/**
 * Lo que hay que mirar antes de apagar una función (§24.3). Todas las consultas son de la empresa de la transacción.
 * Las de caja y descargas pasan por la seguridad por cajas: solo valen si quien las hace ve todas las cajas.
 */
export interface ConsultasParaApagar {
  turnosAbiertos(): Promise<number>;
  /** Pedidos sin entregar de cajas con turno a los que les falta cobro: para cobrarlos hay que encenderla y abrir un turno. */
  pedidosPorCobrarEnTurno(): Promise<number>;
  /** Depósitos y traslados vigentes que todavía no se confirman ni se rechazan. */
  movimientosEnTransito(): Promise<number>;
  /** Cajas con turno cuyo último arqueo de cierre contó efectivo. */
  cajasConEfectivoSinRetirar(): Promise<number>;
  saldosDeLaCartera(): Promise<SaldosDeLaCartera>;
  /** Líneas con descarga pendiente y líneas de pedidos sin entregar que descargan. */
  descargasPendientes(): Promise<number>;
  /** Si Inventarios tiene alguna existencia mayor que cero. */
  hayExistencias(): Promise<boolean>;
}

/** El conteo valuado que deja constancia de la mercadería que sigue como inventario periódico (§24.8-D). */
export interface ConteoDeCambioDeControl {
  fecha: string;
  valorCentavos: number;
  contadoPor: string;
  autorizadoPor: string;
  motivo: string;
}

/** El conteo del mismo día que quedó anulado porque otro lo reemplaza, tal como estaba (para la auditoría). */
export interface ConteoReemplazado {
  id: string;
  fecha: string;
  valorCentavos: number;
  contadoPor: string;
  autorizadoPor: string;
  motivo: string;
}

export interface InventariosPeriodicosDeLaEmpresa {
  /**
   * Guarda el conteo. Si ese día ya había uno vigente del mismo tipo, lo anula (con el motivo del nuevo) y lo devuelve:
   * vale el nuevo (decisión del 2026-12-02).
   */
  registrarCambioDeControl(conteo: ConteoDeCambioDeControl): Promise<ConteoReemplazado | null>;
}
