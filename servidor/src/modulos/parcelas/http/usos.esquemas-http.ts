import { z } from 'zod';
import {
  fechaObligatoria,
  fechaOpcional,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { USOS_DE_PARCELA } from '../dominio/uso.js';

/** Forma de lo que llega al abrir un uso; las reglas (otro con detalle, fechas) las revisa el dominio. */
export const esquemaUso = z.object({
  uso: opcionObligatoria(USOS_DE_PARCELA),
  detalle: textoOpcional(120),
  desde: fechaObligatoria(),
  hasta: fechaOpcional(),
  licenciaInab: textoOpcional(60),
  observaciones: textoOpcional(300),
});

/** Forma de una fila del Excel de usos: lo mismo que el formulario, con la parcela por su código. */
export const esquemaUsoEnExcel = esquemaUso.extend({ parcelaCodigo: textoObligatorio(20) });

export const esquemaCierreDeUso = z.object({ hasta: fechaObligatoria() });

export const esquemaParamsDeParcelaUso = z.object({ parcelaId: z.uuid() });
export const esquemaParamsUso = z.object({ usoId: z.uuid() });

export type UsoSolicitado = z.infer<typeof esquemaUso>;
export type CierreDeUsoSolicitado = z.infer<typeof esquemaCierreDeUso>;
export type ParamsDeParcelaUso = z.infer<typeof esquemaParamsDeParcelaUso>;
export type ParamsUso = z.infer<typeof esquemaParamsUso>;
