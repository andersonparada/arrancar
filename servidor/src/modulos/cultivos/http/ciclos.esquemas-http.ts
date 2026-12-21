import { z } from 'zod';
import {
  decimalObligatorio,
  decimalOpcional,
  enteroOpcional,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { UNIDADES_DE_SUPERFICIE } from '../dominio/superficie.js';

const CLASES = ['anual', 'formacion', 'campana', 'productivo'] as const;
const ESTADOS = ['planificado', 'en_curso', 'cerrado', 'anulado'] as const;

const factorDeOcupacion = z
  .union([z.string(), z.number()])
  .nullish()
  .transform((valor) => (valor === null || valor === undefined || valor === '' ? undefined : String(valor).trim()));

/** Una parcela como se escribe: la cantidad en la unidad elegida. */
export const esquemaSuperficie = z.object({
  parcelaId: idObligatorio(),
  cantidad: decimalObligatorio(4),
  unidad: opcionObligatoria(UNIDADES_DE_SUPERFICIE),
  varasPorLadoDeCuerda: enteroOpcional(),
});

export const esquemaParcelaDeCiclo = esquemaSuperficie.extend({ factorDeOcupacion });

const datosEditables = {
  nombre: textoObligatorio(120),
  variedadId: idOpcional(),
  destinoId: idOpcional(),
  asociadoACicloId: idOpcional(),
  fechaDeSiembraPlaneada: fechaObligatoria(),
  fechaDeCosechaEsperada: fechaOpcional(),
  produccionEsperada: decimalOpcional(4),
  observaciones: textoOpcional(500),
};

/** Forma de lo que llega al registrar un ciclo; las reglas de negocio las revisa el dominio. */
export const esquemaCiclo = z.object({
  codigo: textoObligatorio(20),
  localidadId: idObligatorio(),
  clase: opcionObligatoria(CLASES),
  cultivoId: idObligatorio(),
  plantacionId: idOpcional(),
  ...datosEditables,
  parcelas: z.array(esquemaParcelaDeCiclo).min(1, 'Elija al menos una parcela.'),
});

/** Al editar no se acepta el código, la clase, la localidad, el cultivo ni la plantación: no cambian. */
export const esquemaEdicionDeCiclo = z.object({
  ...datosEditables,
  parcelas: z.array(esquemaParcelaDeCiclo).min(1, 'Elija al menos una parcela.'),
});

/** Una fila del Excel de ciclos: el ciclo con una de sus parcelas. */
export const esquemaFilaDeCiclo = esquemaCiclo
  .omit({ parcelas: true })
  .extend(esquemaParcelaDeCiclo.shape)
  .extend({
    fechaDeSiembra: fechaOpcional(),
    fechaDeCorte: fechaOpcional(),
    rubroDelSaldoId: idOpcional(),
    costoAcumulado: decimalOpcional(2),
  });

export const esquemaSiembra = z.object({ fecha: fechaObligatoria() });
export const esquemaAnulacionDeCiclo = z.object({ motivo: textoObligatorio(300) });

export const esquemaFiltrosDeCiclos = z.object({
  localidadId: z.uuid().optional(),
  cultivoId: z.uuid().optional(),
  clase: z.enum(CLASES).optional(),
  estado: z.enum(ESTADOS).optional(),
  parcelaId: z.uuid().optional(),
  anio: z.coerce.number().int().min(1900).max(2200).optional(),
});

export const esquemaParamsCiclo = z.object({ cicloId: z.uuid() });

export type CicloSolicitado = z.infer<typeof esquemaCiclo>;
export type EdicionDeCicloSolicitada = z.infer<typeof esquemaEdicionDeCiclo>;
export type FilaDeCicloSolicitada = z.infer<typeof esquemaFilaDeCiclo>;
export type ParamsCiclo = z.infer<typeof esquemaParamsCiclo>;
export type FiltrosDeCiclosSolicitados = z.infer<typeof esquemaFiltrosDeCiclos>;
