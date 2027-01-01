import {
  CorreccionNoPendiente,
  FaltaConfirmarAviso,
  FaltaMotivoParaAprobarLoPropio,
  LoPropioSoloElDueno,
  LoteNoSePuedeCorregir,
} from './errores-de-correccion.js';

export type EstadoDeCorreccion = 'pedida' | 'aprobada' | 'rechazada' | 'anulada';

export type CodigoDeAviso =
  | 'baja_el_peso'
  | 'ajustes_posteriores'
  | 'conteo_anulado'
  | 'cambia_entre_productos'
  | 'sin_boleta'
  | 'anoto_el_lote'
  | 'salida_facturada'
  | 'corte_semestral';

export interface AvisoDeCorreccion {
  codigo: CodigoDeAviso;
  texto: string;
}

export interface ConfirmacionesDeCorreccion {
  errorDePeso?: boolean;
  noEsLaMismaDiferencia?: boolean;
  vioElConteoAnulado?: boolean;
}

/** Hablan de conteos, ajustes o salidas que pueden ser de bodegas que quien mira no ve. */
const AVISOS_DE_OTRAS_BODEGAS: readonly CodigoDeAviso[] = ['ajustes_posteriores', 'conteo_anulado', 'salida_facturada'];

export const avisosVisibles = (avisos: readonly AvisoDeCorreccion[], veTodasLasBodegas: boolean): AvisoDeCorreccion[] =>
  avisos.filter(({ codigo }) => veTodasLasBodegas || !AVISOS_DE_OTRAS_BODEGAS.includes(codigo));

/** La confirmación que quien aprueba debe marcar por cada aviso que la pide. */
export const CONFIRMACION_DE: Partial<Record<CodigoDeAviso, keyof ConfirmacionesDeCorreccion>> = {
  baja_el_peso: 'errorDePeso',
  ajustes_posteriores: 'noEsLaMismaDiferencia',
  conteo_anulado: 'vioElConteoAnulado',
};

/** @throws CorreccionNoPendiente */
export function exigirPedida(estado: EstadoDeCorreccion): void {
  if (estado !== 'pedida') throw new CorreccionNoPendiente();
}

/** @throws FaltaConfirmarAviso */
export function exigirConfirmaciones(
  avisos: readonly AvisoDeCorreccion[],
  confirmaciones: ConfirmacionesDeCorreccion,
): void {
  const falta = avisos.find(({ codigo }) => {
    const clave = CONFIRMACION_DE[codigo];
    return clave !== undefined && !confirmaciones[clave];
  });
  if (falta) throw new FaltaConfirmarAviso(falta.texto);
}

export interface QuienAprueba {
  /** La pidió él o él anotó el lote. */
  esPropia: boolean;
  /** Es el dueño vigente y puede actuar solo. */
  esElDueno: boolean;
  /** La empresa deja aprobar lo propio. */
  laEmpresaDejaLoPropio: boolean;
  motivo: string | null;
}

/** @throws LoPropioSoloElDueno, FaltaMotivoParaAprobarLoPropio. */
export function marcasDeAprobacion({ esPropia, esElDueno, laEmpresaDejaLoPropio, motivo }: QuienAprueba) {
  if (!esPropia) return { aprobadaPorElDueno: false, autoaprobada: false };
  if (!laEmpresaDejaLoPropio && !esElDueno) throw new LoPropioSoloElDueno();
  if (!motivo) throw new FaltaMotivoParaAprobarLoPropio();
  return { aprobadaPorElDueno: !laEmpresaDejaLoPropio, autoaprobada: laEmpresaDejaLoPropio };
}

export interface FechasDeLaCorreccion {
  fechaDelLote: string;
  hoy: string;
  /** Todos los meses desde el del lote siguen abiertos en Inventarios y Contabilidad. */
  mesAbierto: boolean;
}

/**
 * Con el mes abierto lleva la fecha del lote; cerrado, la de hoy.
 * @throws LoteNoSePuedeCorregir si además el lote es de otro año.
 */
export function fechaDeAplicacion({ fechaDelLote, hoy, mesAbierto }: FechasDeLaCorreccion): string {
  if (mesAbierto) return fechaDelLote;
  if (hoy.slice(0, 4) !== fechaDelLote.slice(0, 4)) {
    throw new LoteNoSePuedeCorregir(
      'El mes del lote está cerrado y es de otro año. Su contador puede reabrirlo, o decidir el ajuste.',
    );
  }
  return hoy;
}

/** Si entre las dos fechas hay un 30 de junio o un 31 de diciembre: esas existencias se informan a la SAT. */
export function cruzaUnCorteSemestral(desde: string, hasta: string): boolean {
  const anio = Number(desde.slice(0, 4));
  return [`${anio}-06-30`, `${anio}-12-31`].some((corte) => desde <= corte && corte < hasta);
}
