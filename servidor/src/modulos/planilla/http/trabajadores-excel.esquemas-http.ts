import { z } from 'zod';
import {
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  opcionObligatoria,
  textoObligatorio,
} from '../../core/compartido/http/esquemas-comunes.js';
import { SEXOS } from '../dominio/datos-de-trabajador.js';
import { TIPOS_DE_CONTRATO } from '../dominio/datos-de-puesto.js';

/** Un código de dos dígitos: Excel guarda «01» como el número 1, así que se completa con ceros. */
const codigoGeografico = z
  .union([z.string(), z.number()])
  .transform((valor) => String(valor).trim().padStart(2, '0'))
  .pipe(z.string().regex(/^\d{2}$/, 'Código inválido: son dos dígitos, por ejemplo 01.'));

const textoOpcionalHasta = (maximo: number) =>
  z
    .string()
    .trim()
    .max(maximo)
    .nullish()
    .transform((valor) => valor || null);

const textoOpcionalDeExcel = textoOpcionalHasta(20);

/**
 * Una fila del Excel de trabajadores: la persona (con fecha de nacimiento obligatoria, P-24) y su puesto. No lleva
 * cuenta, afiliación ni declaración de mayoría de edad.
 */
export const esquemaTrabajadorEnExcel = z.object({
  nombres: textoObligatorio(80),
  apellidos: z.string().trim().max(80).default(''),
  dpi: textoOpcionalDeExcel,
  nit: textoOpcionalDeExcel,
  sexo: opcionObligatoria(SEXOS),
  fechaDeNacimiento: fechaObligatoria(),
  esMadre: z
    .boolean()
    .nullish()
    .transform((valor) => valor ?? false),
  vecindadDepartamentoCodigo: codigoGeografico,
  vecindadMunicipioCodigo: codigoGeografico,
  puestoId: idObligatorio(),
  grupoDePagoId: idObligatorio(),
  localidadId: idObligatorio(),
  fechaDeInicio: fechaObligatoria(),
  fechaDeFinEstimada: fechaOpcional(),
  descripcionDelHecho: textoOpcionalHasta(300),
  antiguedadDesde: fechaOpcional(),
  fechaDeCelebracion: fechaOpcional(),
  motivoDeLaAntiguedad: textoOpcionalHasta(300),
  tipoDeContrato: z
    .enum(TIPOS_DE_CONTRATO)
    .nullish()
    .transform((valor) => valor ?? undefined),
});

export type TrabajadorEnExcel = z.infer<typeof esquemaTrabajadorEnExcel>;
