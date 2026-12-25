import { z } from 'zod';
import {
  decimalObligatorio,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

const comunes = {
  fecha: fechaObligatoria(),
  monto: decimalObligatorio(2),
  referencia: textoOpcional(150),
  observaciones: textoOpcional(2000),
};

/**
 * Forma de lo que llega al solicitar la aprobación de un cheque, una nota de débito o una transferencia: los mismos
 * datos que pide registrarlos, con el tipo; las reglas de negocio las revisa el dominio.
 */
export const esquemaSolicitud = z.discriminatedUnion('tipo', [
  z.object({
    ...comunes,
    tipo: z.literal('cheque'),
    chequeraId: idObligatorio(),
    beneficiario: textoObligatorio(150),
    terceroId: z.uuid().nullable().optional(),
    conceptoId: idObligatorio(),
    noNegociable: z.boolean().default(true),
    paraAbonoEnCuenta: z.boolean().default(false),
  }),
  z.object({
    ...comunes,
    tipo: z.literal('nota_de_debito'),
    cuentaBancariaId: idObligatorio(),
    beneficiario: textoObligatorio(150),
    terceroId: z.uuid().nullable().optional(),
    conceptoId: idObligatorio(),
  }),
  z.object({
    ...comunes,
    tipo: z.literal('transferencia'),
    conceptoId: idOpcional(),
    cuentaOrigenId: idObligatorio(),
    cuentaDestinoId: idObligatorio(),
  }),
]);

export type SolicitudSolicitada = z.infer<typeof esquemaSolicitud>;
