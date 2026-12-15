import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { Puesto } from '../../servicios/puestos.api';
import type { DatosDeRelacion, ModalidadDelPlazo, Relacion, TipoDeContrato } from '../../servicios/trabajadores.api';

/** Lo que muestra cada campo de la relación laboral mientras se edita. */
export interface EdicionDeRelacion {
  fechaDeInicio: string;
  tipoDeContrato: TipoDeContrato;
  modalidadDelPlazo: ModalidadDelPlazo | null;
  descripcionDelHecho: string;
  fechaDeFinEstimada: string;
  contratoEscrito: boolean;
  fechaDeCelebracion: string;
  constanciaVerbalEntregadaEn: string;
  observaciones: string;
}

/** Una relación nueva: contrato verbal indefinido que empieza en la fecha dada. */
export function relacionNueva(fechaDeInicio = ''): EdicionDeRelacion {
  return {
    fechaDeInicio,
    tipoDeContrato: 'indefinido',
    modalidadDelPlazo: null,
    descripcionDelHecho: '',
    fechaDeFinEstimada: '',
    contratoEscrito: false,
    fechaDeCelebracion: '',
    constanciaVerbalEntregadaEn: '',
    observaciones: '',
  };
}

/** Lo que decide la empresa para el plazo de un puesto temporal (`planilla.contratos.modalidad_temporal_predeterminada`). */
export type ModalidadTemporal = Extract<ModalidadDelPlazo, 'hecho' | 'fecha'>;

/** El contrato que propone el puesto: lo permanente es indefinido y lo de temporada, a plazo fijo. */
export const contratoDelPuesto = (puesto: Pick<Puesto, 'naturalezaDeLaLabor'>): TipoDeContrato =>
  puesto.naturalezaDeLaLabor === 'temporal' ? 'plazo_fijo' : 'indefinido';

/** Al cambiar el tipo de contrato, lo que ya no corresponde se limpia y el plazo fijo empieza con fecha pactada. */
export function conTipoDeContrato(edicion: EdicionDeRelacion, tipo: TipoDeContrato): EdicionDeRelacion {
  const aPlazo = tipo === 'plazo_fijo';
  return {
    ...edicion,
    tipoDeContrato: tipo,
    modalidadDelPlazo: aPlazo ? (edicion.modalidadDelPlazo ?? 'fecha') : null,
    descripcionDelHecho: aPlazo ? edicion.descripcionDelHecho : '',
    fechaDeFinEstimada: tipo === 'indefinido' ? '' : edicion.fechaDeFinEstimada,
  };
}

/**
 * Aplica el contrato que propone el puesto: permanente es indefinido; temporal es plazo fijo con la modalidad que
 * configura la empresa (por omisión «hecho», que no dispara la presunción de contrato indefinido).
 */
export function conContratoDelPuesto(
  edicion: EdicionDeRelacion,
  puesto: Pick<Puesto, 'naturalezaDeLaLabor'>,
  modalidadTemporal: ModalidadTemporal,
): EdicionDeRelacion {
  const tipo = contratoDelPuesto(puesto);
  const base = conTipoDeContrato({ ...edicion, modalidadDelPlazo: null }, tipo);
  return tipo === 'plazo_fijo' ? { ...base, modalidadDelPlazo: modalidadTemporal } : base;
}

/** ¿Pide la fecha de fin estimada? Todo contrato que no es indefinido. */
export const pideFechaDeFin = (edicion: Pick<EdicionDeRelacion, 'tipoDeContrato'>): boolean =>
  edicion.tipoDeContrato !== 'indefinido';

/** La relación guardada, para repetir sus datos al reingresar a la persona. */
export function edicionDeLaRelacion(relacion: Relacion): EdicionDeRelacion {
  return {
    fechaDeInicio: '',
    tipoDeContrato: relacion.tipoDeContrato,
    modalidadDelPlazo: relacion.modalidadDelPlazo,
    descripcionDelHecho: textoDeEdicion(relacion.descripcionDelHecho),
    fechaDeFinEstimada: '',
    contratoEscrito: relacion.contratoEscrito,
    fechaDeCelebracion: '',
    constanciaVerbalEntregadaEn: '',
    observaciones: '',
  };
}

/** Lo que se manda al servidor: lo que no corresponde al tipo de contrato va vacío. La antigüedad la propone el servidor. */
export function datosDeRelacion(edicion: EdicionDeRelacion): DatosDeRelacion {
  const aPlazo = edicion.tipoDeContrato === 'plazo_fijo';
  const conHecho = aPlazo && edicion.modalidadDelPlazo === 'hecho';
  return {
    fechaDeInicio: edicion.fechaDeInicio,
    antiguedadDesde: null,
    tipoDeContrato: edicion.tipoDeContrato,
    modalidadDelPlazo: aPlazo ? edicion.modalidadDelPlazo : null,
    descripcionDelHecho: conHecho ? textoONulo(edicion.descripcionDelHecho) : null,
    fechaDeFinEstimada: pideFechaDeFin(edicion) ? textoONulo(edicion.fechaDeFinEstimada) : null,
    contratoEscrito: edicion.contratoEscrito,
    fechaDeCelebracion: edicion.contratoEscrito ? textoONulo(edicion.fechaDeCelebracion) : null,
    fechaDeEnvioADgt: null,
    constanciaVerbalEntregadaEn: edicion.contratoEscrito ? null : textoONulo(edicion.constanciaVerbalEntregadaEn),
    observaciones: textoONulo(edicion.observaciones),
  };
}
