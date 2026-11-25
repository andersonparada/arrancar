import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { BASES_DE_COSTO_ADICIONAL } from '../dominio/costo-adicional.js';

const entradaDelReparto = z.object({
  movimientoDeEntradaId: idObligatorio(),
  /** Solo con la base `manual`: lo que le toca a esta entrada. */
  parte: decimalOpcional(2),
});

/**
 * Un costo adicional nace de una línea de factura del libro (`lineaId`) o de un soporte escrito (`soporte`), no de los
 * dos; cantidades y dinero viajan como texto y las demás reglas las revisa el dominio.
 */
export const esquemaCostoAdicional = z
  .object({
    fecha: fechaObligatoria(),
    lineaId: idOpcional(),
    soporte: textoOpcional(150),
    monto: decimalObligatorio(2),
    base: opcionObligatoria(BASES_DE_COSTO_ADICIONAL),
    observaciones: textoOpcional(500),
    entradas: z.array(entradaDelReparto).min(1, 'Elija al menos una recepción.').max(200),
  })
  .refine((costo) => (costo.lineaId === null) !== (costo.soporte === null), {
    message: 'Elija la línea de la factura o escriba el soporte, no los dos.',
    path: ['soporte'],
  });

export type CostoAdicionalSolicitado = z.infer<typeof esquemaCostoAdicional>;
