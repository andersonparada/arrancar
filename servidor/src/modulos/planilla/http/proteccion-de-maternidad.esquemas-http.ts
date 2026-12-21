import { z } from 'zod';
import { fechaObligatoria, fechaOpcional } from '../../core/compartido/http/esquemas-comunes.js';

/** Solo fechas: ni diagnóstico, ni semanas, ni archivos, ni texto libre (§34 y la decisión del representante, 2026-12-16). */
const datos = {
  fechaDeAviso: fechaObligatoria(),
  fechaDeCertificacion: fechaOpcional(),
  fechaProbableDeParto: fechaOpcional(),
  fechaRealDeParto: fechaOpcional(),
  fechaFinDeLactancia: fechaOpcional(),
};

const motivo = z.string().max(1000);

export const esquemaProteccionNueva = z.object(datos);
export const esquemaCorreccionDeProteccion = z.object({ ...datos, motivo });
export const esquemaCierreDeProteccion = z.object({ fecha: fechaObligatoria() });
export const esquemaAnulacionDeProteccion = z.object({ motivo });
export const esquemaAutorizacion = z.object({
  juzgado: z.string().trim().min(1, 'Campo obligatorio.').max(120),
  expediente: z.string().trim().min(1, 'Campo obligatorio.').max(120),
  fechaDeAutorizacion: fechaObligatoria(),
});

export const esquemaParamsDeLaSeccion = z.object({ trabajadorId: z.uuid() });
export const esquemaParamsDeProteccion = z.object({ trabajadorId: z.uuid(), proteccionId: z.uuid() });

export type ProteccionNueva = z.infer<typeof esquemaProteccionNueva>;
export type CorreccionDeProteccion = z.infer<typeof esquemaCorreccionDeProteccion>;
export type CierreDeProteccion = z.infer<typeof esquemaCierreDeProteccion>;
export type AnulacionDeProteccion = z.infer<typeof esquemaAnulacionDeProteccion>;
export type AutorizacionSolicitada = z.infer<typeof esquemaAutorizacion>;
export type ParamsDeLaSeccion = z.infer<typeof esquemaParamsDeLaSeccion>;
export type ParamsDeProteccion = z.infer<typeof esquemaParamsDeProteccion>;
