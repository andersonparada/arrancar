import { z } from 'zod';
import {
  decimalObligatorio,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { TIPOS_MANUALES } from '../dominio/reglas-de-movimientos.js';

const TIPOS = [...TIPOS_MANUALES, 'abono_de_cartera', 'devolucion'] as const;
const CONFIRMACIONES = ['no_aplica', 'en_transito', 'confirmado', 'rechazado'] as const;

const esquemaCompra = z
  .object({
    bodegaId: idObligatorio(),
    proveedorLibre: textoObligatorio(150),
    renglones: z
      .array(
        z.object({ articuloId: idObligatorio(), cantidad: decimalObligatorio(4), costoTotal: decimalObligatorio(2) }),
      )
      .max(100),
  })
  .nullish()
  .transform((valor) => valor ?? null);

/** Forma de lo que llega al registrar un movimiento; las reglas de cada tipo las revisa el dominio. */
export const esquemaRegistrarMovimiento = z.object({
  turnoId: idObligatorio(),
  tipo: z.enum(TIPOS_MANUALES),
  medioId: idObligatorio(),
  monto: decimalObligatorio(2),
  conceptoId: idOpcional(),
  descripcion: textoOpcional(200),
  referencia: textoOpcional(60),
  fotoArchivoId: idOpcional(),
  autorizacionId: idOpcional(),
  claveDeIdempotencia: idOpcional(),
  compra: esquemaCompra,
});

export const esquemaFiltroDeMovimientos = z.object({
  turnoId: z.uuid().optional(),
  cajaId: z.uuid().optional(),
  tipo: z.enum(TIPOS).optional(),
  confirmacion: z.enum(CONFIRMACIONES).optional(),
});

export const esquemaParamsMovimiento = z.object({ movimientoId: z.uuid() });
export const esquemaAnularMovimiento = z.object({ motivo: textoObligatorio(300) });
export const esquemaRechazarMovimiento = z.object({ turnoDestinoId: idOpcional() }).nullish();
/** Aceptar un traslado (`turnoDestinoId`) o confirmar un depósito con Bancos (cuenta o nota existente, VCJ-10). */
export const esquemaConfirmarMovimiento = z.object({
  turnoDestinoId: idOpcional(),
  cuentaBancariaId: idOpcional(),
  movimientoDeBancoId: idOpcional(),
  fecha: fechaOpcional(),
  referencia: textoOpcional(60),
});

export type RegistrarMovimientoSolicitado = z.infer<typeof esquemaRegistrarMovimiento>;
export type FiltroDeMovimientosSolicitado = z.infer<typeof esquemaFiltroDeMovimientos>;
export type ParamsMovimiento = z.infer<typeof esquemaParamsMovimiento>;
export type AnularMovimientoSolicitado = z.infer<typeof esquemaAnularMovimiento>;
export type ConfirmarMovimientoSolicitado = z.infer<typeof esquemaConfirmarMovimiento>;
export type RechazarMovimientoSolicitado = z.infer<typeof esquemaRechazarMovimiento>;
