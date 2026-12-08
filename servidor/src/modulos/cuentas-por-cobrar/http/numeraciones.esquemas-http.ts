import { z } from 'zod';
import { idOpcional, opcionObligatoria, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import { DOCUMENTOS_NUMERADOS } from '../dominio/numeracion-de-control.js';

/** Lo que se escribe del prefijo; el dominio exige de 2 a 6 letras o dígitos y le da un mensaje claro. */
const MAXIMO_ESCRITO_DEL_PREFIJO = 20;
const NUMERO_MAXIMO = 9_999_999;

const [primero, ...demas] = DOCUMENTOS_NUMERADOS;

/** Qué se escribe para crear una numeración de control; las reglas de negocio las revisa el dominio. */
export const esquemaNumeracionNueva = z.object({
  nombre: textoObligatorio(80),
  documento: opcionObligatoria([primero!, ...demas]),
  formaId: idOpcional(),
  cajaId: idOpcional(),
  prefijo: textoObligatorio(MAXIMO_ESCRITO_DEL_PREFIJO),
});

/** Lo que se puede cambiar: sin documentos, todo; con documentos, solo el nombre y si está activa. */
export const esquemaCambioDeNumeracion = z.object({
  nombre: textoObligatorio(80),
  prefijo: textoObligatorio(MAXIMO_ESCRITO_DEL_PREFIJO),
  cajaId: idOpcional(),
  activa: z.boolean(),
});

/** Reemplazar: otro prefijo y otro nombre; el documento, la forma y la caja se conservan. */
export const esquemaReemplazoDeNumeracion = z.object({
  nombre: textoObligatorio(80),
  prefijo: textoObligatorio(MAXIMO_ESCRITO_DEL_PREFIJO),
});

/** El número con que sigue la numeración: un entero de 1 a 9 999 999. */
export const esquemaNumeroInicial = z.object({ numero: z.number().int().min(1).max(NUMERO_MAXIMO) });

export const esquemaParamsNumeracion = z.object({ numeracionId: z.uuid() });

export type NumeracionNuevaSolicitada = z.infer<typeof esquemaNumeracionNueva>;
export type CambioDeNumeracionSolicitado = z.infer<typeof esquemaCambioDeNumeracion>;
export type ReemplazoSolicitado = z.infer<typeof esquemaReemplazoDeNumeracion>;
export type NumeroInicialSolicitado = z.infer<typeof esquemaNumeroInicial>;
export type ParamsNumeracion = z.infer<typeof esquemaParamsNumeracion>;
