import { esDePrestacionAnual } from './detalles-de-planilla';
import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type {
  DatosDePlanillaNueva,
  EstadoDePlanilla,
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
    capturarNovedades: estado === 'borrador' && planilla.tipo !== 'vacaciones' && !esDePrestacionAnual(planilla.tipo),
    pagar: estado === 'aprobada',
  };
}

/** El texto de un período: «5-2026». */
export const numeroDePlanilla = (planilla: Pick<Planilla, 'numero' | 'anio'>): string =>
  numeroConAnio(planilla.numero, planilla.anio);

/** Lo que se escribe al crear una planilla. */
export interface EdicionDePlanillaNueva {
  abierta: boolean;
  /** La de vacaciones paga los goces que empiezan en el rango, antes de que salgan. */
  tipo: 'ordinaria' | 'vacaciones';
  grupoDePagoId: string | null;
  desde: string;
  hasta: string;
  fechaDePago: string;
  mesDeSeguridadSocial: string;
  /** Lo trae la sugerencia; `null` mientras no se sabe. */
  inicioDeLaEmpresa: string | null;
  primeraDelGrupo: boolean;
  primerDiaAnotado: string | null;
}

export const planillaNuevaCerrada = (): EdicionDePlanillaNueva => ({
  abierta: false,
  tipo: 'ordinaria',
  grupoDePagoId: null,
  desde: '',
  hasta: '',
  fechaDePago: '',
  mesDeSeguridadSocial: '',
  inicioDeLaEmpresa: null,
  primeraDelGrupo: false,
  primerDiaAnotado: null,
});

/** Cambiar de tipo borra las fechas: el rango de una de vacaciones no es un período del grupo. */
export const conElTipo = (edicion: EdicionDePlanillaNueva, tipo: EdicionDePlanillaNueva['tipo']) => ({
  ...planillaNuevaCerrada(),
  abierta: edicion.abierta,
  grupoDePagoId: edicion.grupoDePagoId,
  tipo,
});

/** Pone las fechas que el servidor sugiere para el siguiente período del grupo. */
export function conLaSugerencia(edicion: EdicionDePlanillaNueva, sugerencia: SugerenciaDePlanilla) {
  return {
    ...edicion,
    desde: sugerencia.desde,
    hasta: sugerencia.hasta,
    fechaDePago: sugerencia.fechaDePago,
    mesDeSeguridadSocial: sugerencia.mesDeSeguridadSocial,
    inicioDeLaEmpresa: sugerencia.inicioDeLaEmpresa,
    primeraDelGrupo: sugerencia.primeraDelGrupo,
    primerDiaAnotado: sugerencia.primerDiaAnotado,
  };
}

/** Avisa, sin bloquear, de un período que cruza el día de inicio de la empresa: lo anterior ya se pagó fuera. */
export function avisoDelInicio({ desde, hasta, inicioDeLaEmpresa }: EdicionDePlanillaNueva): string | null {
  if (!inicioDeLaEmpresa || !desde || !(desde < inicioDeLaEmpresa && inicioDeLaEmpresa <= hasta)) return null;
  const inicio = formatearFecha(inicioDeLaEmpresa);
  return `Este período empieza antes del ${inicio}, el día de inicio de la empresa: lo anterior ya se pagó fuera del sistema. Escriba ${inicio} en «Del» para no pagarlo otra vez.`;
}

/** En la primera planilla del grupo, avisa sin bloquear de los días que quedarían atrás. */
export function avisoDeLaPrimera(edicion: EdicionDePlanillaNueva): string | null {
  const { desde, primeraDelGrupo, primerDiaAnotado, inicioDeLaEmpresa } = edicion;
  if (!primeraDelGrupo || !desde) return null;
  if (primerDiaAnotado && primerDiaAnotado < desde) {
    return `Hay días anotados desde el ${formatearFecha(primerDiaAnotado)} que no están en ninguna planilla. Empiece por ese período para no dejarlos sin pagar.`;
  }
  if (!inicioDeLaEmpresa || desde <= inicioDeLaEmpresa) return null;
  return `Es la primera planilla de este grupo y la empresa empezó el ${formatearFecha(inicioDeLaEmpresa)}. Si falta pagar días de antes, escriba en «Del» el día en que empieza ese período.`;
}

/** Con el inicio a mitad de mes, la primera planilla no trae lo que se pagó fuera antes de ese día. */
export function avisoDelMesPartido({
  hasta,
  inicioDeLaEmpresa,
  primeraDelGrupo,
}: EdicionDePlanillaNueva): string | null {
  if (!primeraDelGrupo || !inicioDeLaEmpresa || inicioDeLaEmpresa.endsWith('-01')) return null;
  if (hasta.slice(0, 7) !== inicioDeLaEmpresa.slice(0, 7)) return null;
  return 'La declaración del IGSS y el ISR de este mes se completan con lo pagado fuera de Arrancar.';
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

function problemaDelRango({ tipo, desde, hasta }: EdicionDePlanillaNueva): string | null {
  if (!desde || !hasta) return null;
  if (hasta < desde) return 'El período no puede terminar antes de empezar.';
  if (tipo !== 'vacaciones' || desde.slice(0, 7) === hasta.slice(0, 7)) return null;
  return 'Los primeros días de vacaciones de una planilla van en un mismo mes.';
}

/** Lo que falta o está al revés, por campo, antes de molestar al servidor. */
export function problemasDePlanillaNueva(edicion: EdicionDePlanillaNueva): Record<string, string> {
  const problemas: Record<string, string> = {};
  if (!edicion.grupoDePagoId) problemas.grupoDePagoId = 'Elija el grupo de pago.';
  if (!edicion.desde) problemas.desde = 'Escriba desde cuándo empieza el período.';
  if (!edicion.hasta) problemas.hasta = 'Escriba hasta cuándo llega el período.';
  const delRango = problemaDelRango(edicion);
  if (delRango) problemas.hasta = delRango;
  return problemas;
}

export function datosDePlanillaNueva(edicion: EdicionDePlanillaNueva): DatosDePlanillaNueva {
  return {
    ...(edicion.tipo === 'vacaciones' ? { tipo: edicion.tipo } : {}),
    grupoDePagoId: edicion.grupoDePagoId ?? '',
    desde: edicion.desde,
    hasta: edicion.hasta,
    fechaDePago: edicion.fechaDePago || null,
    mesDeSeguridadSocial: edicion.mesDeSeguridadSocial || null,
  };
}

export * from './aprobacion-de-planilla';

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

/** Lo que la lista dice de las planillas que ya se calcularon y nadie ha aprobado. */
export const avisoDePorAprobar = (cuantas: number): string =>
  cuantas === 1
    ? '1 planilla está calculada y espera su aprobación.'
    : `${cuantas} planillas están calculadas y esperan su aprobación.`;
