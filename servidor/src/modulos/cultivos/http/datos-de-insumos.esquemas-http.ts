import { z } from 'zod';
import {
  decimalOpcional,
  enteroOpcional,
  idObligatorio,
  opcionOpcional,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';

/** Forma de lo que llega al guardar los datos de un insumo; las reglas de negocio las revisa el dominio. */
export const esquemaDatosDeInsumo = z.object({
  ingredienteActivo: textoOpcional(120),
  registro: textoOpcional(40),
  diasDeCarencia: enteroOpcional(),
  diasDeReingreso: enteroOpcional(),
  categoriaToxicologica: opcionOpcional(['ia', 'ib', 'ii', 'iii', 'iv', 'u']),
  dosisPorHectarea: decimalOpcional(4),
});

/** La misma forma con el artículo dentro, para el Excel (en la API el artículo va en la ruta). */
export const esquemaDatosDeInsumoConArticulo = esquemaDatosDeInsumo.extend({ articuloId: idObligatorio() });

export const esquemaParamsDatosDeInsumo = z.object({ articuloId: z.uuid() });

export type DatosDeInsumoSolicitados = z.infer<typeof esquemaDatosDeInsumo>;
export type ParamsDatosDeInsumo = z.infer<typeof esquemaParamsDatosDeInsumo>;
