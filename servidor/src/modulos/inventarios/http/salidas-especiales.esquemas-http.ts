import { z } from 'zod';
import {
  fechaObligatoria,
  idObligatorio,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { CAUSAS_DE_SALIDA_ESPECIAL } from '../dominio/documento.js';
import { renglones } from './movimientos.esquemas-http.js';

/** La factura que la empresa emitió afuera: número y autorización (UUID) juntos, o ninguno. */
const fel = {
  serieFel: textoOpcional(60),
  numeroFel: textoOpcional(60),
  autorizacionFel: textoOpcional(36),
};

export const esquemaSalidaEspecial = z.object({
  fecha: fechaObligatoria(),
  bodegaId: idObligatorio(),
  causa: opcionObligatoria(CAUSAS_DE_SALIDA_ESPECIAL),
  soporte: textoObligatorio(150),
  entregadoA: textoOpcional(150),
  observaciones: textoOpcional(500),
  ...fel,
  renglones,
});

export const esquemaFel = z.object(fel);

export type SalidaEspecialSolicitada = z.infer<typeof esquemaSalidaEspecial>;
export type FelSolicitada = z.infer<typeof esquemaFel>;
