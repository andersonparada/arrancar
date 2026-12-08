import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al registrar una transferencia; las reglas de negocio las revisa el dominio. */
export const esquemaTransferencia = z.object({
  cuentaOrigenId: idObligatorio(),
  cuentaDestinoId: idObligatorio(),
  fecha: fechaObligatoria(),
  /** Lo que sale de la cuenta origen, en su moneda. */
  monto: decimalObligatorio(2),
  /** Obligatorio si las dos cuentas son de monedas distintas: lo que entró a la cuenta destino, en su moneda. */
  montoDestino: decimalOpcional(2),
  referencia: textoOpcional(150),
  observaciones: textoOpcional(2000),
  /** Solo al pagar una tarjeta o recibir un adelanto: el concepto de la pata de la cuenta monetaria. */
  conceptoId: idOpcional(),
  /** En una cuenta en moneda extranjera: confirma usar el tipo de cambio anterior al de la fecha (§4.1). */
  confirmarTipoAnterior: z.boolean().optional(),
  /** Confirma que lo escrito se aleje más del 2 % de la referencia del día. */
  confirmarDiferencia: z.boolean().optional(),
});

export const esquemaParamsTransferencia = z.object({ transferenciaId: z.uuid() });

/** `fecha` es la de los dos inversos: la escribe el usuario; por omisión, hoy. */
export const esquemaAnulacionDeTransferencia = z.object({
  motivo: z.string().trim().min(1).max(500),
  fecha: z.iso.date().optional(),
});

export const esquemaEliminacionDeTransferencia = z.object({ motivo: z.string().trim().min(1).max(500) });

/** Filtros de la lista: de una cuenta (como origen o destino) y entre dos fechas (`AAAA-MM-DD`, incluidas). */
export const esquemaFiltroDeTransferencias = z.object({
  cuentaBancariaId: z.uuid().optional(),
  desde: z.iso.date().optional(),
  hasta: z.iso.date().optional(),
});

export type TransferenciaSolicitada = z.infer<typeof esquemaTransferencia>;
export type ParamsTransferencia = z.infer<typeof esquemaParamsTransferencia>;
export type SolicitudDeAnulacionDeTransferencia = z.infer<typeof esquemaAnulacionDeTransferencia>;
export type SolicitudDeEliminacionDeTransferencia = z.infer<typeof esquemaEliminacionDeTransferencia>;
export type FiltroDeTransferenciasSolicitado = z.infer<typeof esquemaFiltroDeTransferencias>;
