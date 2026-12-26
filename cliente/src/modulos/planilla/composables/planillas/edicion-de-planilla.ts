import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import type {
  DatosDeAprobacion,
  DatosDePlanillaNueva,
  EstadoDePlanilla,
  FichaDeAprobacion,
  JornadasDeLaPlanilla,
  Planilla,
  SugerenciaDePlanilla,
} from '../../servicios/planillas.api';

/** Cómo se llama cada estado de la planilla en pantalla. */
export const NOMBRES_DE_ESTADO_DE_PLANILLA: Record<EstadoDePlanilla, string> = {
  borrador: 'Borrador',
  calculada: 'Calculada',
  aprobada: 'Aprobada',
  pagada: 'Pagada',
  anulada: 'Anulada',
};

export const TONOS_DE_ESTADO: Record<EstadoDePlanilla, 'campo' | 'trigo' | 'tierra' | 'rojo'> = {
  borrador: 'tierra',
  calculada: 'trigo',
  aprobada: 'campo',
  pagada: 'campo',
  anulada: 'rojo',
};

/** Qué botones se ofrecen según el estado de la planilla; el servidor decide en cada acción si de verdad procede. */
export interface AccionesDeLaPlanilla {
  calcular: boolean;
  volverABorrador: boolean;
  aprobar: boolean;
  anular: boolean;
  descartar: boolean;
  complementaria: boolean;
  ajustarLineas: boolean;
  capturarNovedades: boolean;
  pagar: boolean;
}

export function accionesDeLaPlanilla(planilla: Pick<Planilla, 'estado' | 'tipo'>): AccionesDeLaPlanilla {
  const { estado } = planilla;
  const abierta = estado === 'borrador' || estado === 'calculada';
  return {
    calcular: abierta,
    volverABorrador: estado === 'calculada',
    aprobar: estado === 'calculada',
    anular: estado === 'aprobada',
    descartar: abierta,
    complementaria: (estado === 'aprobada' || estado === 'pagada') && planilla.tipo === 'ordinaria',
    ajustarLineas: estado === 'calculada',
    capturarNovedades: estado === 'borrador',
    pagar: estado === 'aprobada',
  };
}

/** El texto de un período: «5-2026». */
export const numeroDePlanilla = (planilla: Pick<Planilla, 'numero' | 'anio'>): string =>
  numeroConAnio(planilla.numero, planilla.anio);

/** Lo que se escribe al crear una planilla. */
export interface EdicionDePlanillaNueva {
  abierta: boolean;
  grupoDePagoId: string | null;
  desde: string;
  hasta: string;
  fechaDePago: string;
  mesDeSeguridadSocial: string;
}

export const planillaNuevaCerrada = (): EdicionDePlanillaNueva => ({
  abierta: false,
  grupoDePagoId: null,
  desde: '',
  hasta: '',
  fechaDePago: '',
  mesDeSeguridadSocial: '',
});

/** Pone las fechas que el servidor sugiere para el siguiente período del grupo. */
export function conLaSugerencia(edicion: EdicionDePlanillaNueva, sugerencia: SugerenciaDePlanilla) {
  return {
    ...edicion,
    desde: sugerencia.desde,
    hasta: sugerencia.hasta,
    fechaDePago: sugerencia.fechaDePago,
    mesDeSeguridadSocial: sugerencia.mesDeSeguridadSocial,
  };
}

const primerDiaDelMes = (fecha: string): string => (fecha ? `${fecha.slice(0, 7)}-01` : '');

/**
 * Al cambiar el fin del período, la fecha de pago y el mes del IGSS lo siguen mientras sigan siendo los que salían del
 * fin anterior; lo que la persona escribió (o vació) a mano se respeta.
 */
export function conElNuevoFin(edicion: EdicionDePlanillaNueva, finAnterior: string): EdicionDePlanillaNueva {
  const sigueElPago = edicion.fechaDePago === finAnterior;
  const sigueElMes = edicion.mesDeSeguridadSocial === primerDiaDelMes(finAnterior);
  return {
    ...edicion,
    fechaDePago: sigueElPago ? edicion.hasta : edicion.fechaDePago,
    mesDeSeguridadSocial: sigueElMes ? primerDiaDelMes(edicion.hasta) : edicion.mesDeSeguridadSocial,
  };
}

/** Lo que falta o está al revés, por campo, antes de molestar al servidor. */
export function problemasDePlanillaNueva(edicion: EdicionDePlanillaNueva): Record<string, string> {
  const problemas: Record<string, string> = {};
  if (!edicion.grupoDePagoId) problemas.grupoDePagoId = 'Elija el grupo de pago.';
  if (!edicion.desde) problemas.desde = 'Escriba desde cuándo empieza el período.';
  if (!edicion.hasta) problemas.hasta = 'Escriba hasta cuándo llega el período.';
  if (edicion.desde && edicion.hasta && edicion.hasta < edicion.desde) {
    problemas.hasta = 'El período no puede terminar antes de empezar.';
  }
  return problemas;
}

export function datosDePlanillaNueva(edicion: EdicionDePlanillaNueva): DatosDePlanillaNueva {
  return {
    grupoDePagoId: edicion.grupoDePagoId ?? '',
    desde: edicion.desde,
    hasta: edicion.hasta,
    fechaDePago: edicion.fechaDePago || null,
    mesDeSeguridadSocial: edicion.mesDeSeguridadSocial || null,
  };
}

const LARGO_MINIMO_DEL_MOTIVO = 10;
const LARGO_MAXIMO_DEL_MOTIVO = 300;

/** Qué motivos pide aprobar: los que la ficha encontró y la política de la empresa exige. */
export interface MotivosPedidos {
  bajoMinimo: boolean;
  sinDocumento: boolean;
  /** La empresa deja aprobar con jornadas sin repartir, explicándolo. */
  jornadasSinRepartir: boolean;
}

const pide = (hallazgos: number | undefined, exige: boolean | undefined): boolean =>
  (hallazgos ?? 0) > 0 && exige === true;

export const motivosPedidos = (
  ficha: FichaDeAprobacion | null,
  jornadas: JornadasDeLaPlanilla | null = null,
): MotivosPedidos => ({
  jornadasSinRepartir:
    jornadas?.alAprobar === 'avisar' && jornadas.jornadas.some((j) => j.pendiente === 'sin_repartir'),
  bajoMinimo: pide(ficha?.recibosBajoElMinimo, ficha?.exigeMotivoBajoMinimo),
  sinDocumento: pide(ficha?.recibosSinDocumentoExcedido, ficha?.exigeMotivoSinDocumento),
});

function problemaDelMotivo(texto: string): string | null {
  const largo = texto.trim().length;
  if (largo < LARGO_MINIMO_DEL_MOTIVO) return `Explique el motivo con al menos ${LARGO_MINIMO_DEL_MOTIVO} letras.`;
  if (largo > LARGO_MAXIMO_DEL_MOTIVO) return `El motivo lleva hasta ${LARGO_MAXIMO_DEL_MOTIVO} letras.`;
  return null;
}

export interface EdicionDeAprobacion {
  abierta: boolean;
  motivoBajoMinimo: string;
  motivoSinDocumento: string;
  motivoJornadasSinRepartir: string;
}

export const aprobacionCerrada = (): EdicionDeAprobacion => ({
  abierta: false,
  motivoBajoMinimo: '',
  motivoSinDocumento: '',
  motivoJornadasSinRepartir: '',
});

/** Los motivos que faltan o son muy cortos, solo de los que la planilla pide. */
export function problemasDeAprobacion(edicion: EdicionDeAprobacion, pedidos: MotivosPedidos): Record<string, string> {
  const problemas: Record<string, string> = {};
  const bajo = pedidos.bajoMinimo ? problemaDelMotivo(edicion.motivoBajoMinimo) : null;
  const sinDocumento = pedidos.sinDocumento ? problemaDelMotivo(edicion.motivoSinDocumento) : null;
  if (bajo) problemas.motivoBajoMinimo = bajo;
  if (sinDocumento) problemas.motivoSinDocumento = sinDocumento;
  const jornadas = pedidos.jornadasSinRepartir ? problemaDelMotivo(edicion.motivoJornadasSinRepartir) : null;
  if (jornadas) problemas.motivoJornadasSinRepartir = jornadas;
  return problemas;
}

/** Manda solo los motivos que la planilla pide. */
export function datosDeAprobacion(edicion: EdicionDeAprobacion, pedidos: MotivosPedidos): DatosDeAprobacion {
  return {
    motivoBajoMinimo: pedidos.bajoMinimo ? edicion.motivoBajoMinimo.trim() : null,
    motivoSinDocumento: pedidos.sinDocumento ? edicion.motivoSinDocumento.trim() : null,
    motivoJornadasSinRepartir: pedidos.jornadasSinRepartir ? edicion.motivoJornadasSinRepartir.trim() : null,
  };
}

export interface EdicionDeAnulacion {
  abierta: boolean;
  motivo: string;
  fecha: string;
}

export const anulacionCerrada = (): EdicionDeAnulacion => ({ abierta: false, motivo: '', fecha: '' });

export function problemasDeAnulacion(edicion: EdicionDeAnulacion): Record<string, string> {
  return edicion.motivo.trim() ? {} : { motivo: 'Escriba por qué se anula la planilla.' };
}

/** Quién calculó o ajustó y quiénes intervinieron, para recordar a quien aprueba que no puede ser el mismo. */
export function textoDeLaMismaPersona(planilla: Pick<Planilla, 'aprobadaPorLaMismaPersona'>): string | null {
  return planilla.aprobadaPorLaMismaPersona ? 'La aprobó una persona que también intervino en ella.' : null;
}
