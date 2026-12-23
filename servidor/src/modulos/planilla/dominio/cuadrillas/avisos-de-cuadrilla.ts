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

/** Lo que le falta a la cuadrilla para poder dar de alta a alguien al repartir. */
export type DatoDelPlazo = 'vigenteHasta' | 'descripcionDelHecho';

/** Lo que hace falta para saber el plazo del alta: el puesto y la modalidad de la empresa. */
export interface PlazoDelPuesto {
  naturalezaDelPuesto: string | null;
  /** `planilla.contratos.modalidad_temporal_predeterminada`. */
  modalidadTemporal: 'hecho' | 'fecha';
}

/**
 * Con un puesto temporal, el alta al repartir necesita la fecha final (fecha de fin estimada del contrato) y, con la
 * modalidad `hecho`, también la descripción del hecho. Con uno permanente, nada.
 */
export function datosQueFaltanDelPlazo(datos: DatosDeCuadrilla, plazo: PlazoDelPuesto): DatoDelPlazo[] {
  if (datos.clase !== 'propia' || plazo.naturalezaDelPuesto !== 'temporal') return [];
  return [
    ...(datos.vigenteHasta === null ? (['vigenteHasta'] as const) : []),
    ...(plazo.modalidadTemporal === 'hecho' && datos.descripcionDelHecho === null
      ? (['descripcionDelHecho'] as const)
      : []),
  ];
}

/** Lo que de la cuadrilla llega al contrato: la fecha y el hecho, solo si el puesto es temporal. */
export function plazoDelAlta(datos: DatosDeCuadrilla, naturalezaDelPuesto: string) {
  const temporal = naturalezaDelPuesto === 'temporal';
  return {
    fechaDeFinEstimada: temporal ? datos.vigenteHasta : null,
    descripcionDelHecho: temporal ? datos.descripcionDelHecho : null,
  };
}

/** Los códigos de los avisos de una cuadrilla: se calculan, no se guardan. */
export function avisosDeCuadrilla(datos: DatosDeCuadrilla, plazo: PlazoDelPuesto): string[] {
  return [
    ...(motivosDeIntermediario(datos).length > 0 ? ['posible_intermediario'] : []),
    ...(datosQueFaltanDelPlazo(datos, plazo).length > 0 ? ['cuadrilla_sin_plazo'] : []),
    ...(datos.clase === 'propia' && datos.encargadoTrabajadorId === null ? ['cuadrilla_sin_encargado'] : []),
  ];
}
