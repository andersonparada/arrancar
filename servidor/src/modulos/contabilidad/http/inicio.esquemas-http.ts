import { z } from 'zod';
import { textoOpcional } from '../../core/compartido/http/esquemas-comunes.js';
import { CASOS_DE_INICIO } from '../dominio/inicio.js';

/** Forma de lo que llega al iniciar la contabilidad; las reglas de negocio las revisa el dominio. */
export const esquemaInicio = z.object({
  fecha: z.iso.date(),
  caso: z.enum(CASOS_DE_INICIO),
  mascara: z.string().trim().min(1, 'Campo obligatorio.').max(40),
  plantilla: textoOpcional(60),
  firmaRepresentante: textoOpcional(150),
  firmaContador: textoOpcional(150),
  registroDelContador: textoOpcional(30),
  motivo: textoOpcional(300),
});

/** Sin cuerpo cuando no hay nada que justificar. */
export const esquemaArmarAperturas = z.object({ motivo: textoOpcional(300) }).nullish();

export type ArmadoSolicitado = z.infer<typeof esquemaArmarAperturas>;

export type InicioSolicitado = z.infer<typeof esquemaInicio>;

/** La fecha de inicio con la que se quiere ver lo que armarían las aperturas de los módulos. */
export const esquemaVistaPrevia = z.object({ fecha: z.iso.date() });

export type VistaPreviaSolicitada = z.infer<typeof esquemaVistaPrevia>;

/**
 * Una fila del Excel de la partida de apertura: la cuenta y el tercero salen resueltos de sus columnas. Los montos son
 * texto con decimales; que sean positivos y que lleve solo uno de los dos lo revisa la partida.
 */
export const esquemaLineaDeAperturaDeExcel = z.object({
  cuentaId: z.uuid(),
  debe: z
    .string()
    .nullish()
    .transform((valor) => valor ?? null),
  haber: z
    .string()
    .nullish()
    .transform((valor) => valor ?? null),
  terceroId: z
    .uuid()
    .nullish()
    .transform((valor) => valor ?? null),
  descripcion: textoOpcional(300),
});
