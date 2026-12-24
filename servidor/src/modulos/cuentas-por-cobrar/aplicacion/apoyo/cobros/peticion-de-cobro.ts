import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { ReglaDeRetencionRecibida } from '../../../../core/contratos/libro-de-ventas.contratos.js';
import type { AnticipoPedido } from '../../../dominio/cobros/anticipos.js';
import type { ClaseDeRecibo } from '../../../dominio/cobros/clases-de-recibo.js';
import type { FormaQueSeRegistra, MedioDeCobro } from '../../../dominio/cobros/medios-del-cobro.js';
import type { AplicacionACargo } from '../../../dominio/reparto-de-abono.js';

/** Una retención que el cliente descontó y que se informa al cobrar (Libro de ventas la registra). */
export interface RetencionNuevaPedida {
  cargoId: string;
  regla: ReglaDeRetencionRecibida;
  /** Dinero como texto con dos decimales. */
  base: string;
  monto: string;
  motivo?: string | undefined;
}

/** Lo que llega de la pantalla o de la API para registrar un cobro; el dinero va como texto con dos decimales. */
export interface PeticionDeCobro {
  clienteId: string;
  forma: FormaQueSeRegistra;
  medio?: MedioDeCobro | undefined;
  /** Hoy si falta. */
  fecha?: string | undefined;
  /** En «solo retenciones» no se escribe; en una nota ligada es el de la nota. */
  monto?: string | undefined;
  /** Solo en un depósito: la cuenta donde entró el dinero. */
  cuentaBancariaId?: string | undefined;
  /** Solo en una nota ligada. */
  movimientoId?: string | undefined;
  referencia?: string | undefined;
  bancoDelCheque?: string | undefined;
  aplicaciones: Array<{ cargoId: string; monto: string }>;
  /** Retenciones que Libro de ventas ya tiene registradas y sin descontar. */
  /** `cargoId` dice de qué documento es la que no trae uno (saldo inicial). */
  retenciones: Array<{ retencionId: string; cargoId?: string | undefined }>;
  retencionesNuevas: RetencionNuevaPedida[];
  anticipo?: AnticipoPedido | undefined;
  /** En qué recibo queda un anticipo: obligatoria si no abona ningún cargo. */
  claseDelSaldoAFavor?: ClaseDeRecibo | undefined;
  /** Lo que falta de un cargo abonado y se perdona, hasta el tope de la empresa. */
  diferenciasMenores?: Array<{ cargoId: string; monto: string }> | undefined;
  /** Si quien cobra tiene `cuentas-por-cobrar.ajustes.crear`. */
  puedeAjustar?: boolean | undefined;
  /** Solo en un cobro directo sobre el tope: la autorización de la segunda persona. */
  autorizacionId?: string | undefined;
  /** La genera la pantalla al abrir: repetirla con el mismo contenido responde el recibo ya creado. */
  claveDeIdempotencia?: string | undefined;
  /** Si quien cobra tiene `cuentas-por-cobrar.cobros.directo`. */
  puedeCobrarDirecto: boolean;
}

/** Las líneas pedidas, ya en centavos. */
export const lineasEnCentavos = (pedido: Pick<PeticionDeCobro, 'aplicaciones'>): AplicacionACargo[] =>
  pedido.aplicaciones.map(({ cargoId, monto }) => ({ cargoId, montoCentavos: aCentavos(monto) }));
