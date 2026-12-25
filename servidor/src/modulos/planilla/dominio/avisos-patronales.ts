import type { DatosPatronales, EstadoDeInscripcion } from './datos-patronales.js';

/** Algo que el usuario debe saber de su empresa sin que le impida trabajar. */
export interface AvisoDeEmpresa {
  codigo: string;
  mensaje: string;
}

const EMPRESA_NO_INSCRITA: AvisoDeEmpresa = {
  codigo: 'empresa_no_inscrita_en_igss',
  mensaje:
    'Desde el Acuerdo Gubernativo 9-2023 todo patrono con un trabajador debe inscribirse en el IGSS y reportar a todos sus trabajadores. ' +
    'Sin afiliación, la SAT puede negar la deducción del salario en el ISR, el IGSS puede cobrar cuotas atrasadas con recargos y las prestaciones se deben igual. ' +
    'Mientras la empresa no esté inscrita, la planilla no calcula ni retiene el IGSS.',
};

const INSCRIPCION_EN_TRAMITE: AvisoDeEmpresa = {
  codigo: 'inscripcion_en_tramite',
  mensaje:
    'La inscripción en el IGSS está en trámite: la planilla calcula y retiene las cuotas, pero hay que registrar el número patronal en cuanto lo den.',
};

/**
 * Los avisos de la inscripción (C4 y D22-19). Todavía no se limitan a «hay al menos un trabajador activo» porque aún
 * no existen los trabajadores (PL-3): por ahora salen siempre que la empresa no esté inscrita.
 */
export function avisosDeInscripcion(estado: EstadoDeInscripcion): AvisoDeEmpresa[] {
  if (estado === 'no_inscrita') return [EMPRESA_NO_INSCRITA];
  if (estado === 'en_tramite') return [INSCRIPCION_EN_TRAMITE];
  return [];
}

const AGRICOLA_CON_IRTRA: AvisoDeEmpresa = {
  codigo: 'actividad_agricola_con_irtra',
  mensaje: 'La agricultura y la ganadería normalmente no pagan IRTRA. Revíselo con su contador.',
};

/** El aviso de una actividad agrícola con la casilla del IRTRA encendida: no la apaga, lo decide la empresa. */
export function avisosDeIrtra({ actividadPredeterminada, aplicaIrtra }: DatosPatronales): AvisoDeEmpresa[] {
  return actividadPredeterminada === 'agricola' && aplicaIrtra ? [AGRICOLA_CON_IRTRA] : [];
}

const CODIGO_DE_RESERVA = 'reserva_de_indemnizacion_sin_decidir';

const RESERVA_SOBRE_UTILIDADES: AvisoDeEmpresa = {
  codigo: CODIGO_DE_RESERVA,
  mensaje:
    'Está en régimen sobre utilidades: decida con su contador si llevará reserva para indemnizaciones y pida el cambio a soporte.',
};

const RESERVA_SIN_REGIMEN: AvisoDeEmpresa = {
  codigo: CODIGO_DE_RESERVA,
  mensaje: 'Decida con su contador si llevará reserva para indemnizaciones y pida el cambio a soporte.',
};

/**
 * El aviso de la reserva para indemnizaciones mientras la empresa no elija (PL-PROV-0). Sin régimen conocido el texto es
 * neutro; con un régimen que no es sobre utilidades no hay aviso, porque la reserva no baja su ISR.
 */
export function avisosDeReserva(regimen: { regimenIsr: string | null } | null): AvisoDeEmpresa[] {
  if (regimen === null) return [RESERVA_SIN_REGIMEN];
  return regimen.regimenIsr === 'utilidades' ? [RESERVA_SOBRE_UTILIDADES] : [];
}
