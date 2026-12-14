import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  fechaObligatoria,
  idObligatorio,
  idOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al dar alimento a un lote; las reglas de negocio las revisa el dominio. */
export const esquemaSuministro = z
  .object({
    fecha: fechaObligatoria(),
    articuloId: idObligatorio(),
    bodegaId: idObligatorio(),
    cantidad: decimalObligatorio(3),
    kilos: decimalOpcional(2),
    conceptoDeGastoId: idOpcional(),
    loteId: idOpcional(),
    observaciones: textoOpcional(300),
  })
  .strict();

export const esquemaAnulacionDeSuministro = z.object({ motivo: textoObligatorio(300) }).strict();

export const esquemaParamsLoteConSuministros = z.object({ loteId: z.uuid() });

export const esquemaParamsSuministro = z.object({ suministroId: z.uuid() });

export const esquemaFiltroDeSuministros = z.object({
  loteId: z.uuid().optional(),
  articuloId: z.uuid().optional(),
  desde: fechaObligatoria().optional(),
  hasta: fechaObligatoria().optional(),
});

export type SuministroSolicitado = z.infer<typeof esquemaSuministro>;
export type AnulacionDeSuministroSolicitada = z.infer<typeof esquemaAnulacionDeSuministro>;
export type ParamsLoteConSuministros = z.infer<typeof esquemaParamsLoteConSuministros>;
export type ParamsSuministro = z.infer<typeof esquemaParamsSuministro>;
export type FiltroDeSuministrosSolicitado = z.infer<typeof esquemaFiltroDeSuministros>;
