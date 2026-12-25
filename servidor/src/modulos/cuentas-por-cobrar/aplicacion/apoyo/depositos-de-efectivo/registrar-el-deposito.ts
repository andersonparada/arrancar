import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  MAXIMO_DE_RECIBOS_POR_DEPOSITO,
  type DepositoDeEfectivo,
} from '../../../dominio/cobros/deposito-de-efectivo.js';
import { DatoDeCobroFaltante } from '../../../dominio/cobros/errores-de-cobros.js';
import { ReciboNoDepositable } from '../../../dominio/cobros/errores-de-depositos.js';
import { DepositoDeEfectivoRegistrado } from '../../../dominio/cobros/eventos-de-depositos.js';
import { depositoAuditado } from '../../dto/deposito-de-efectivo.dto.js';
import { RECURSO_DE_DEPOSITOS, type DependenciasDeDepositar } from './dependencias-de-depositos.js';

/** Lo que llega de la pantalla o de la API; el dinero va como texto con dos decimales. */
export interface PeticionDeDeposito {
  cuentaBancariaId: string;
  /** Hoy si falta. */
  fecha?: string | undefined;
  cobroIds: string[];
  /** De ventas de contado y otros movimientos, sin recibo; puede ser negativo. */
  montoSinRecibo?: string | undefined;
  /** Por qué pasa de lo guardado o por qué se anota tarde. */
  motivoDeExceso?: string | undefined;
  /** Lo que se depositó de verdad (boleta del banco). */
  montoDepositado: string;
  /** Obligatorio si lo depositado no es el total de recibos y sin recibo. */
  motivoDeDiferencia?: string | undefined;
  /** La boleta o referencia del depósito. */
  referencia?: string | undefined;
}

/** Lo que el servidor saca de la petición: cuadre, medida y fecha. */
export type DepositoCalculado = Omit<
  DepositoDeEfectivo,
  'id' | 'cuentaBancariaId' | 'movimientoId' | 'referencia' | 'estado' | 'cobroIds'
>;

export interface DepositoPorAsentar {
  pedido: PeticionDeDeposito;
  calculado: DepositoCalculado;
  /** Lo que se hace con el depósito que se reemplaza, ya registrada en Bancos la nota nueva. */
  antesDeGuardar?: () => Promise<void>;
}

export function exigirElTamanoDeLaLista(cobroIds: readonly string[]): void {
  if (cobroIds.length > MAXIMO_DE_RECIBOS_POR_DEPOSITO) {
    throw new DatoDeCobroFaltante('cobroIds', `Un depósito admite hasta ${MAXIMO_DE_RECIBOS_POR_DEPOSITO} recibos.`);
  }
}

async function guardarYLigar(depositos: DependenciasDeDepositar['depositos'], deposito: DepositoDeEfectivo) {
  const { id, cobroIds } = deposito;
  await depositos.agregar(deposito);
  const ligados = cobroIds.length ? await depositos.ligarRecibos(id, cobroIds) : 0;
  if (ligados !== cobroIds.length) throw new ReciboNoDepositable('otra persona ya depositó alguno de los recibos.');
}

/** Ordena la nota a Bancos, guarda el depósito, liga sus recibos, deja el rastro y lo publica. @returns su id. */
export async function registrarElDeposito(
  { depositos, banco, auditoria, publicadorEventos }: DependenciasDeDepositar,
  operador: Operador,
  { pedido, calculado, antesDeGuardar }: DepositoPorAsentar,
): Promise<string> {
  const id = crypto.randomUUID();
  const referencia = pedido.referencia?.trim() || null;
  const cuentaBancariaId = pedido.cuentaBancariaId;
  const { fecha, montoDepositadoCentavos: montoCentavos } = calculado;
  const { movimientoId } = await banco.registrar(operador, {
    ...{ depositoId: id, cuentaBancariaId, fecha, montoCentavos, referencia },
  });
  await antesDeGuardar?.();
  const deposito: DepositoDeEfectivo = {
    ...{ id, cuentaBancariaId, movimientoId, referencia, ...calculado },
    estado: 'vigente',
    cobroIds: pedido.cobroIds,
  };
  await guardarYLigar(depositos, deposito);
  const anterior = depositoAuditado(deposito);
  await auditoria.registrar({ recurso: RECURSO_DE_DEPOSITOS, registroId: id, accion: 'crear', anterior });
  await publicadorEventos.publicar([new DepositoDeEfectivoRegistrado(operador.empresaId, deposito)]);
  return id;
}
