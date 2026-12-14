import { z } from 'zod';
import {
  decimalObligatorio,
  fechaObligatoria,
  opcionObligatoria,
  textoObligatorio,
} from '../../core/compartido/http/esquemas-comunes.js';
import { CLAVES_DE_PARAMETROS } from '../dominio/parametros-legales.js';
import { ACTIVIDADES_DE_SALARIO_MINIMO } from '../dominio/salario-minimo.js';

const circunscripcion = z.union([z.literal(1), z.literal(2)], 'La circunscripción es 1 o 2.');
const fuente = textoObligatorio(300);

/** `fecha` pide lo que rige ese día; sin ella se devuelve todo el historial. */
export const esquemaConsultaDeVigencia = z.object({ fecha: fechaObligatoria().optional() });

export const esquemaConsultaDelCalendario = z.object({
  anio: z.coerce.number().int().min(2000, 'Año fuera de rango.').max(2100, 'Año fuera de rango.'),
});

export const esquemaNuevoParametro = z.object({
  clave: opcionObligatoria(CLAVES_DE_PARAMETROS),
  vigenteDesde: fechaObligatoria(),
  valor: decimalObligatorio(4),
  fuente,
});

export const esquemaNuevoSalarioMinimo = z.object({
  actividad: opcionObligatoria(ACTIVIDADES_DE_SALARIO_MINIMO),
  circunscripcion,
  vigenteDesde: fechaObligatoria(),
  diario: decimalObligatorio(2),
  mensual: decimalObligatorio(2),
  fuente,
});

export const esquemaNuevaCircunscripcion = z.object({
  departamentoCodigo: z.string().regex(/^\d{2}$/, 'Código inválido: son dos dígitos, por ejemplo 01.'),
  circunscripcion,
  vigenteDesde: fechaObligatoria(),
  fuente,
});

export const esquemaNuevoEscalon = z.object({
  antiguedadMinimaMeses: z.number().int('Escriba un número entero.').min(0).max(1200),
  comparacion: opcionObligatoria(['mayor', 'mayor_o_igual']).default('mayor_o_igual'),
  mesesCubiertos: z.number().int('Escriba un número entero.').min(1).max(120),
  porcentaje: decimalObligatorio(4),
  vigenteDesde: fechaObligatoria(),
  fuente,
});

export const esquemaNuevoAsuetoLaboral = z.object({
  fecha: fechaObligatoria(),
  efecto: opcionObligatoria(['agrega', 'quita']),
  nombre: textoObligatorio(80),
  medioDia: z.boolean().default(false),
  aplicaA: opcionObligatoria(['todos', 'madres']).default('todos'),
  fuente,
});

export type ConsultaDeVigencia = z.infer<typeof esquemaConsultaDeVigencia>;
export type ConsultaDelCalendario = z.infer<typeof esquemaConsultaDelCalendario>;
