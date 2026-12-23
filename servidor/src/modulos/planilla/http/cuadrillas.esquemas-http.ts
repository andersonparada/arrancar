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
import {
  CLASES_DE_CUADRILLA,
  DOCUMENTOS_DE_COBRO,
  ESTADOS_DE_CUADRILLA,
} from '../dominio/cuadrillas/datos-de-cuadrilla.js';

const siONo = () =>
  z
    .boolean()
    .nullish()
    .transform((valor) => valor ?? null);

const camposDeCuadrilla = {
  nombre: textoObligatorio(80),
  clase: opcionObligatoria(CLASES_DE_CUADRILLA),
  localidadId: idObligatorio(),
  grupoDePagoId: idOpcional(),
  puestoId: idOpcional(),
  encargadoTrabajadorId: idOpcional(),
  conceptoDeUnidadesId: idOpcional(),
  unidad: textoOpcional(30),
  descripcionDelHecho: textoOpcional(300),
  contratistaTerceroId: idOpcional(),
  numeroPatronalDelContratista: textoOpcional(12),
  contratoEscrito: siONo(),
  mediosPropios: siONo(),
  empresaDirigeElTrabajo: siONo(),
  documentoDeCobro: opcionOpcional(DOCUMENTOS_DE_COBRO),
  tarifaDiaria: decimalOpcional(2),
  tarifaPorUnidad: decimalOpcional(4),
  vigenteDesde: fechaObligatoria(),
  vigenteHasta: fechaOpcional(),
  observaciones: textoOpcional(300),
};

/** Forma de lo que llega; las reglas las revisa el dominio. */
export const esquemaCuadrilla = z.object({ ...camposDeCuadrilla, tarifaDesde: fechaOpcional() });
export const esquemaCuadrillaEnExcel = z.object(camposDeCuadrilla);

export const esquemaConsultaDeCuadrillas = z.object({
  estado: z.enum(ESTADOS_DE_CUADRILLA).optional(),
  clase: z.enum(CLASES_DE_CUADRILLA).optional(),
  localidadId: z.uuid().optional(),
  grupoDePagoId: z.uuid().optional(),
  texto: z.string().trim().max(80).optional(),
});

export const esquemaCierre = z.object({ vigenteHasta: fechaObligatoria() });
export const esquemaReapertura = z.object({ vigenteHasta: fechaOpcional() });
export const esquemaParamsCuadrilla = z.object({ cuadrillaId: z.uuid() });

export type CuadrillaSolicitada = z.infer<typeof esquemaCuadrilla>;
export type ConsultaDeCuadrillas = z.infer<typeof esquemaConsultaDeCuadrillas>;
export type ParamsCuadrilla = z.infer<typeof esquemaParamsCuadrilla>;
