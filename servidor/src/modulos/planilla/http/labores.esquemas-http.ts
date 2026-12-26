import { z } from 'zod';
import {
  decimalOpcional,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { CANTIDADES_PROPUESTAS, DESTINOS_DE_LABOR, FORMAS_DE_PAGO_DE_LABOR } from '../dominio/datos-de-labor.js';
import { ACTIVIDADES_DE_SALARIO_MINIMO } from '../dominio/salario-minimo.js';

export const esquemaLabor = z.object({
  nombre: textoObligatorio(60),
  destinoDelCosto: opcionOpcional(DESTINOS_DE_LABOR),
  actividad: opcionOpcional(ACTIVIDADES_DE_SALARIO_MINIMO),
  construccionOMejora: z.boolean().default(false),
  peligrosa: z.boolean().default(false),
  /** La labor de Cultivos donde se trabaja («En una siembra»). */
  tipoDeLaborId: idOpcional(),
});

export const esquemaForma = z.object({
  variante: textoOpcional(40),
  forma: opcionObligatoria(FORMAS_DE_PAGO_DE_LABOR),
  unidad: textoOpcional(30),
  medida: textoOpcional(60),
  usaJornalDeLaPersona: z
    .boolean()
    .nullish()
    .transform((valor) => valor ?? null),
  seSumaAlDia: z.boolean().default(false),
  cantidadPropuesta: opcionObligatoria(CANTIDADES_PROPUESTAS).default('por_persona'),
  m2PorUnidad: decimalOpcional(4),
  conceptoId: idOpcional(),
  predeterminada: z.boolean().default(false),
});

export const esquemaPrecio = z.strictObject({
  formaDeLaborId: idObligatorio(),
  localidadId: idOpcional(),
  precio: z
    .union([z.string(), z.number()])
    .transform((valor) => String(valor).trim())
    .pipe(z.string().regex(/^\d{1,10}(\.\d{1,4})?$/, 'Escriba el precio con hasta cuatro decimales.'))
    .refine((valor) => Number(valor) > 0, 'El precio debe ser mayor que cero.'),
  vigenteDesde: fechaObligatoria(),
  motivo: z
    .string()
    .trim()
    .max(300)
    .nullish()
    .transform((valor) => valor || null)
    .refine((valor) => valor === null || valor.length >= 10, 'Explique el motivo con al menos 10 letras.'),
  acuerdoFirmadoEn: fechaOpcional(),
});

export const esquemaAnulacionDePrecio = z.object({
  motivo: textoObligatorio(300).refine((valor) => valor.length >= 10, 'Explique el motivo con al menos 10 letras.'),
});
export const esquemaParamsLabor = z.object({ laborId: z.uuid() });
export const esquemaParamsForma = z.object({ laborId: z.uuid(), formaId: z.uuid() });
export const esquemaParamsPrecio = z.object({ precioId: z.uuid() });
export const esquemaConsultaDePrecios = z.object({ formaDeLaborId: z.uuid().optional() });

export type LaborSolicitada = z.infer<typeof esquemaLabor>;
export type FormaSolicitada = z.infer<typeof esquemaForma>;
export type PrecioSolicitado = z.infer<typeof esquemaPrecio>;
export type AnulacionDePrecio = z.infer<typeof esquemaAnulacionDePrecio>;
export type ParamsLabor = z.infer<typeof esquemaParamsLabor>;
export type ParamsForma = z.infer<typeof esquemaParamsForma>;
export type ParamsPrecio = z.infer<typeof esquemaParamsPrecio>;
export type ConsultaDePrecios = z.infer<typeof esquemaConsultaDePrecios>;
