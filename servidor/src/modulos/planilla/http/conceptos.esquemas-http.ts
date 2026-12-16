import { z } from 'zod';
import {
  decimalOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { BASES_DE_PORCENTAJE, FORMAS_DE_CALCULO } from '../dominio/datos-de-concepto.js';
import { NATURALEZAS_VALIDAS } from '../dominio/naturalezas.js';

/** Forma de lo que llega al crear o cambiar un concepto; las reglas de negocio las revisa el dominio. */
export const esquemaConcepto = z.object({
  codigo: z
    .string()
    .trim()
    .min(1, 'Campo obligatorio.')
    .max(16)
    .transform((codigo) => codigo.toUpperCase()),
  nombre: textoObligatorio(80),
  nombreEnRecibo: textoOpcional(40),
  tipo: opcionObligatoria(['ingreso', 'descuento', 'aporte_patronal', 'provision']),
  naturaleza: opcionObligatoria(NATURALEZAS_VALIDAS),
  formaDeCalculo: opcionObligatoria(FORMAS_DE_CALCULO),
  referenciaDeProductividad: textoOpcional(300),
  valor: decimalOpcional(4),
  proporcional: z.boolean().default(true),
  baseDePorcentaje: opcionOpcional(BASES_DE_PORCENTAJE),
  conceptosBaseIds: z.array(z.uuid()).max(50).default([]),
  unidad: textoOpcional(30),
  formulaTexto: textoOpcional(300),
  ordenEnRecibo: z
    .number()
    .int()
    .min(0)
    .max(32000)
    .nullish()
    .transform((orden) => orden ?? 0),
  imprimir: z.boolean().default(true),
  activo: z.boolean().default(true),
});

/** Lo que trae una fila de Excel: lo mismo, salvo los conceptos de la base (se arman en pantalla) (S9). */
export const esquemaConceptoEnExcel = esquemaConcepto.omit({ conceptosBaseIds: true });

/** Las afectaciones no se importan ni se editan con el concepto: se ajustan aparte, con su permiso y su motivo (S9). */
export const esquemaAjusteDeAfectaciones = z.object({
  afectaciones: z.object({
    afectaSeguridadSocial: z.boolean(),
    afectaIsr: z.boolean(),
    afectaIndemnizacion: z.boolean(),
    afectaAguinaldoBono14: z.boolean(),
    afectaVacaciones: z.boolean(),
    cuentaParaMinimo: z.boolean(),
    afectaBaseEmbargable: z.boolean(),
  }),
  motivo: textoObligatorio(300),
});

const datosDeEjemplo = z
  .record(z.string().max(40), z.string().max(20))
  .refine((datos) => Object.keys(datos).length <= 60, 'Demasiados datos de ejemplo.')
  .default({});

/** La fórmula a probar y sus datos de ejemplo; el dominio revisa el texto y los números. */
export const esquemaPruebaDeFormula = z.object({
  formulaTexto: z.string().trim().min(1, 'Campo obligatorio.').max(300),
  variables: datosDeEjemplo,
  parametros: datosDeEjemplo,
  conceptos: datosDeEjemplo,
});

export const esquemaParamsConcepto = z.object({ conceptoId: z.uuid() });

export type ConceptoSolicitado = z.infer<typeof esquemaConcepto>;
export type PruebaDeFormulaSolicitada = z.infer<typeof esquemaPruebaDeFormula>;
export type AjusteSolicitado = z.infer<typeof esquemaAjusteDeAfectaciones>;
export type ParamsConcepto = z.infer<typeof esquemaParamsConcepto>;
