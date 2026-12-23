import type { DatosDeCuadrilla } from './datos-de-cuadrilla.js';

export type MotivoDeIntermediario =
  'sin_numero_patronal' | 'sin_medios_propios' | 'factura_especial' | 'la_empresa_dirige';

export const TEXTOS_DE_MOTIVOS: Record<MotivoDeIntermediario, string> = {
  sin_numero_patronal: 'sin número patronal',
  sin_medios_propios: 'no trabaja con sus propios medios',
  factura_especial: 'cobra con factura especial',
  la_empresa_dirige: 'la empresa dirige el trabajo',
};

type DatosDelContratista = Pick<
  DatosDeCuadrilla,
  'clase' | 'numeroPatronalDelContratista' | 'mediosPropios' | 'documentoDeCobro' | 'empresaDirigeElTrabajo'
>;

/** Por qué un contratista puede ser solo un intermediario (CT art. 5). Solo avisa (P-22). */
export function motivosDeIntermediario(datos: DatosDelContratista): MotivoDeIntermediario[] {
  if (datos.clase !== 'contratista') return [];
  const motivos: Array<[boolean, MotivoDeIntermediario]> = [
    [datos.numeroPatronalDelContratista === null, 'sin_numero_patronal'],
    [datos.mediosPropios === false, 'sin_medios_propios'],
    [datos.documentoDeCobro === 'factura_especial', 'factura_especial'],
    [datos.empresaDirigeElTrabajo === true, 'la_empresa_dirige'],
  ];
  return motivos.filter(([aplica]) => aplica).map(([, motivo]) => motivo);
}

/** Con un puesto temporal y sin fecha final ni hecho descrito, no se podrá dar de alta a nadie al repartir. */
export function sinPlazoParaDarDeAlta(datos: DatosDeCuadrilla, naturalezaDelPuesto: string | null): boolean {
  return naturalezaDelPuesto === 'temporal' && datos.vigenteHasta === null && datos.descripcionDelHecho === null;
}

/** Los códigos de los avisos de una cuadrilla: se calculan, no se guardan. */
export function avisosDeCuadrilla(datos: DatosDeCuadrilla, naturalezaDelPuesto: string | null): string[] {
  return [
    ...(motivosDeIntermediario(datos).length > 0 ? ['posible_intermediario'] : []),
    ...(sinPlazoParaDarDeAlta(datos, naturalezaDelPuesto) ? ['cuadrilla_sin_plazo'] : []),
  ];
}
