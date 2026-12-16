import { z } from 'zod';
import { fechaObligatoria, opcionObligatoria, textoObligatorio } from '../../core/compartido/http/esquemas-comunes.js';
import { ESPECIES } from '../dominio/especies.js';
import { TIPOS_DE_BAJA } from '../dominio/tipos-de-salida.js';

export { esquemaFiltroDelBalance } from './leche.esquemas-http.js';

const especie = opcionObligatoria(ESPECIES).optional();
const finca = z.uuid().optional();
const periodo = { desde: fechaObligatoria(), hasta: fechaObligatoria() };
const aFecha = { fecha: fechaObligatoria().optional() };
const siONo = z
  .enum(['true', 'false'])
  .transform((valor) => valor === 'true')
  .optional();

/** Movimiento del hato y mortalidad: un período de hasta un año, de una finca o de todas, y una especie. */
export const esquemaFiltroDeMovimiento = z.object({ ...periodo, localidadId: finca, especie });

export const esquemaFiltroDeExistencias = z.object({ ...aFecha, localidadId: finca, especie });

export const esquemaFiltroDeCarga = z.object({ ...aFecha, localidadId: finca, especie });

export const esquemaFiltroDeRetiros = z.object({ ...aFecha, localidadId: finca });

export const esquemaFiltroDeGanadoAjeno = z.object({
  ...periodo,
  localidadId: finca,
  propietario: textoObligatorio(150).optional(),
});

export const esquemaFiltroDeGananciaDePeso = z.object({
  ...periodo,
  loteId: z.uuid().optional(),
  categoria: textoObligatorio(40).optional(),
});

export const esquemaFiltroDeIndicadores = z.object({ ...periodo, localidadId: finca });

export const esquemaFiltroDeGuias = z.object({ ...periodo, localidadId: finca, sinGuia: siONo });

export const esquemaFiltroDeComprasYVentas = z.object({
  ...periodo,
  localidadId: finca,
  terceroId: z.uuid().optional(),
});

export const esquemaFiltroDeBajasConSoporte = z.object({
  ...periodo,
  localidadId: finca,
  tipo: opcionObligatoria(TIPOS_DE_BAJA).optional(),
});

/** El conteo cerrado: por su id, o por la finca y la fecha del más reciente de ese día. */
export const esquemaFiltroDeConteo = z
  .object({ conteoId: z.uuid().optional(), localidadId: finca, ...aFecha, especie })
  .refine(
    (filtro) => filtro.conteoId !== undefined || (filtro.localidadId !== undefined && filtro.fecha !== undefined),
    {
      message: 'Indique el conteo, o la finca y la fecha.',
    },
  );

export const esquemaParamsDeKardex = z.object({ animalId: z.uuid() });

export type FiltroDeMovimientoSolicitado = z.infer<typeof esquemaFiltroDeMovimiento>;
export type FiltroDeExistenciasSolicitado = z.infer<typeof esquemaFiltroDeExistencias>;
export type FiltroDeCargaSolicitado = z.infer<typeof esquemaFiltroDeCarga>;
export type FiltroDeRetirosSolicitado = z.infer<typeof esquemaFiltroDeRetiros>;
export type FiltroDeGanadoAjenoSolicitado = z.infer<typeof esquemaFiltroDeGanadoAjeno>;
export type FiltroDeGananciaSolicitado = z.infer<typeof esquemaFiltroDeGananciaDePeso>;
export type FiltroDeIndicadoresSolicitado = z.infer<typeof esquemaFiltroDeIndicadores>;
export type FiltroDeGuiasSolicitado = z.infer<typeof esquemaFiltroDeGuias>;
export type FiltroDeComprasYVentasSolicitado = z.infer<typeof esquemaFiltroDeComprasYVentas>;
export type FiltroDeBajasConSoporteSolicitado = z.infer<typeof esquemaFiltroDeBajasConSoporte>;
export type FiltroDeConteoSolicitado = z.infer<typeof esquemaFiltroDeConteo>;
export type ParamsDeKardexSolicitados = z.infer<typeof esquemaParamsDeKardex>;

/** El kárdex no lleva filtro: todo va en la ruta (el animal). */
export const esquemaVacio = z.object({});
