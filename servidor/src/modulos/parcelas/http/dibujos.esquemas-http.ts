import { z } from 'zod';
import {
  fechaObligatoria,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { FORMATOS_DE_ARCHIVO, METODOS_DE_DIBUJO, SISTEMAS_DE_ORIGEN } from '../dominio/dibujo/dibujo.js';
import { CIFRAS_DE_TABLA, FILAS_DE_TABLA } from '../dominio/dibujo/tabla-de-coordenadas.js';

const posicion = z.tuple([z.number(), z.number()]);
const metros = z.number().min(0).max(99_999);

const esquina = z.object({
  nombre: textoOpcional(40),
  precisionM: metros,
  lecturas: z.number().int().min(1).max(10_000),
  corte: z.boolean(),
});

/** Los topes de forma cortan antes de calcular; las reglas las revisa el dominio. */
export const esquemaDibujo = z.object({
  claveDeIdempotencia: z.uuid(),
  metodo: opcionObligatoria(METODOS_DE_DIBUJO),
  formatoDeArchivo: opcionObligatoria(FORMATOS_DE_ARCHIVO).nullable().default(null),
  sistemaDeOrigen: opcionObligatoria(SISTEMAS_DE_ORIGEN),
  hechoEl: fechaObligatoria(),
  realizadoPor: textoOpcional(120),
  /** Partes → anillos (contorno y huecos) → `[longitud, latitud]`. */
  geometria: z
    .array(z.array(z.array(posicion).min(3).max(2001)).min(1).max(51))
    .min(1)
    .max(20),
  esquinas: z.array(esquina).min(3).max(2000).nullable().default(null),
  precision: z.object({ tipicaM: metros, peorM: metros }).nullable().default(null),
  errorDeCierreM: metros.nullable().default(null),
  nombreDeArchivo: textoOpcional(255),
  huellaDeArchivo: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .nullable()
    .default(null),
});

const cifra = z.number().min(CIFRAS_DE_TABLA.minima).max(CIFRAS_DE_TABLA.maxima);

/** Solo números: los nombres de los puntos y cómo venían escritos se quedan en el navegador. */
export const esquemaTabla = z.object({
  filas: z
    .array(z.object({ x: cifra, y: cifra }))
    .min(FILAS_DE_TABLA.minimo)
    .max(FILAS_DE_TABLA.maximo),
});

export const esquemaAnulacionDeDibujo = z.object({ motivo: textoObligatorio(300) });
export const esquemaParamsDibujo = z.object({ dibujoId: z.uuid() });
export const esquemaParamsDeParcelaDibujo = z.object({ parcelaId: z.uuid() });

export const esquemaConsultaDePlano = z.object({ localidadId: z.uuid() });
