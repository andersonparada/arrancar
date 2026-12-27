import type { ClaseDeDescuento, DatosDeAnulacion, Descuento } from '../../servicios/descuentos.tipos';
import {
  anticipoCargado,
  anticipoQuePuedeSerError,
  anulacionPorErrorVacia,
  confirmacionDeMontoMenor,
  datosPorError,
  erroresPorError,
  lineasDelEfectivo,
  type EdicionDeAnulacionPorError,
} from './anulacion-por-error';
import { camposDeLaClase } from './campos-de-la-clase';
import type { ResolucionDeLaOrden } from '../../servicios/embargos.tipos';

export type AccionDeCierre = 'terminar' | 'anular';

/** Por qué se anula una deuda con el patrono o un anticipo entregado. No se propone ninguna: la elige la persona. */
export type CausaDeAnulacion = 'registro_por_error' | 'condonacion';

export const CAUSAS_DE_ANULACION: { valor: CausaDeAnulacion; texto: string }[] = [
  { valor: 'registro_por_error', texto: 'Se registró por error' },
  { valor: 'condonacion', texto: 'Se le perdona al trabajador' },
];

/** La ventana de terminar o anular un descuento: pide el motivo y muestra qué va a pasar. */
export interface EdicionDeCierre {
  abierta: boolean;
  accion: AccionDeCierre;
  descuento: Descuento | null;
  /** Nombre de la persona, para decir a quién le pasa. */
  persona: string;
  motivo: string;
  causa: CausaDeAnulacion | null;
  /** Solo al anular por error un anticipo entregado sin Bancos. */
  porError: EdicionDeAnulacionPorError;
  /** Solo al terminar un embargo: las resoluciones de la orden y la que se elige. */
  resoluciones: ResolucionDeLaOrden[];
  resolucionId: string | null;
  /** El embargo está mal registrado: no lleva resolución y siempre lo autoriza otra persona. */
  porErrorDeRegistro: boolean;
  /** Quien termina un embargo común por error confirma que no era una pensión mal anotada. */
  noEraPension: boolean;
  /** Con Bancos activo se dice qué hacer con el efectivo que vuelve a la caja. */
  bancosActivo: boolean;
  /** El anticipo salió del dinero guardado de las ventas: al anularlo, vuelve allí. */
  delDineroGuardado: boolean;
  /** Si ya se sabe de dónde salió; mientras no, no se dice qué hacer con el efectivo. */
  procedencia: Procedencia;
}

export type Procedencia = 'sabida' | 'averiguando' | 'no_se_sabe';

const sinResolucion = () => ({ resoluciones: [], resolucionId: null, porErrorDeRegistro: false, noEraPension: false });

/** Al terminar un embargo se puede decir que está mal registrado. */
export const eligeResolucion = ({ accion, descuento }: Pick<EdicionDeCierre, 'accion' | 'descuento'>): boolean =>
  accion === 'terminar' && !!descuento && camposDeLaClase(descuento.clase).esEmbargo;

export const cierreCerrado = (): EdicionDeCierre => ({
  abierta: false,
  accion: 'terminar',
  descuento: null,
  persona: '',
  motivo: '',
  causa: null,
  porError: anulacionPorErrorVacia(),
  bancosActivo: false,
  delDineroGuardado: false,
  procedencia: 'sabida',
  ...sinResolucion(),
});

export const cierreAbierto = (
  accion: AccionDeCierre,
  descuento: Descuento,
  { persona, bancosActivo = false }: { persona: string; bancosActivo?: boolean },
): EdicionDeCierre => ({
  bancosActivo,
  delDineroGuardado: false,
  procedencia: 'sabida',
  abierta: true,
  accion,
  descuento,
  persona,
  ...sinResolucion(),
  motivo: '',
  causa: null,
  porError: anulacionPorErrorVacia(descuento.montoTotal ?? '', descuento.fechaDePago ?? descuento.fechaDeInicio),
});

/** Al anular una deuda con el patrono o un anticipo entregado hay que decir si fue un error o un perdón. */
export const pideCausa = ({ accion, descuento }: Pick<EdicionDeCierre, 'accion' | 'descuento'>): boolean =>
  accion === 'anular' &&
  !!descuento &&
  (descuento.clase === 'deuda_con_el_patrono' || anticipoQuePuedeSerError(descuento));

/** Un anticipo registrado por error además responde qué pasó con el dinero, salvo el cargado como saldo. */
export const preguntaPorLaCaja = (edicion: EdicionDeCierre): boolean =>
  pideCausa(edicion) &&
  edicion.descuento?.clase === 'anticipo' &&
  !anticipoCargado(edicion.descuento) &&
  edicion.causa === 'registro_por_error';

/** La pregunta sobre el dinero, nombrando de dónde salió cuando se sabe. */
export function preguntaDelDinero({ procedencia, delDineroGuardado }: EdicionDeCierre): string {
  if (procedencia !== 'sabida') return '¿Salió el dinero?';
  return delDineroGuardado ? '¿Salió el dinero guardado de las ventas?' : '¿Salió el dinero de la caja?';
}

/** Terminar por error un embargo común: una pensión anotada así no se cierra, se corrige. */
export const preguntaPorLaPension = (edicion: EdicionDeCierre): boolean =>
  eligeResolucion(edicion) && edicion.porErrorDeRegistro && edicion.descuento?.clase === 'embargo_comun';

export const AVISO_DE_LA_PENSION =
  '¿El oficio es de una pensión? No la termine por error: corrija la clase. Si la termina, ese dinero podría devolverse al trabajador.';

/** Al terminar un embargo: la resolución o, por error de registro en un común, que no era una pensión. */
function erroresDelEmbargo(edicion: EdicionDeCierre): Record<string, string> {
  if (preguntaPorLaPension(edicion) && !edicion.noEraPension) {
    return { noEraPension: 'Confirme que no es una pensión anotada como embargo común.' };
  }
  return eligeResolucion(edicion) && !edicion.porErrorDeRegistro && !edicion.resolucionId
    ? { resolucionId: 'Elija la resolución, o regístrela primero.' }
    : {};
}

/** Los problemas que se ven sin el servidor, por campo. */
export function erroresDelCierre(edicion: EdicionDeCierre): Record<string, string> {
  const problema = errorDelMotivo(edicion.motivo);
  return {
    ...(problema ? { motivo: problema } : {}),
    ...erroresDelEmbargo(edicion),
    ...(pideCausa(edicion) && !edicion.causa ? { causa: 'Elija por qué se anula.' } : {}),
    ...(preguntaPorLaCaja(edicion) ? erroresPorError(edicion.porError, edicion.descuento!) : {}),
  };
}

/** El mensaje que hay que confirmar antes de enviar, o `null`. */
export function confirmacionDelCierre(edicion: EdicionDeCierre): string | null {
  if (!preguntaPorLaCaja(edicion)) return null;
  const { porError, descuento, bancosActivo, delDineroGuardado, procedencia } = edicion;
  const sabida = procedencia === 'sabida';
  const menor = confirmacionDeMontoMenor(porError, descuento!, sabida ? delDineroGuardado : null);
  if (!menor || !sabida || !bancosActivo || delDineroGuardado) return menor;
  return [menor, ...lineasDelEfectivo(porError, descuento!, { bancosActivo })].join(' ');
}

/** Lo que se envía al anular. */
export const datosDeAnulacion = (edicion: EdicionDeCierre): DatosDeAnulacion => ({
  motivo: edicion.motivo.trim(),
  ...(pideCausa(edicion) ? { causa: edicion.causa! } : {}),
  ...(preguntaPorLaCaja(edicion) ? datosPorError(edicion.porError) : {}),
});

export const LARGO_MINIMO_DEL_MOTIVO = 10;
export const LARGO_MAXIMO_DEL_MOTIVO = 300;

/** Cuándo usar el error de registro, y qué pasa. */
export const AYUDA_DEL_ERROR_DE_REGISTRO =
  'Use esta opción solo si esta persona no tiene esa orden o si se registró dos veces. Se deja de retener cuando otra ' +
  'persona lo autorice, después de revisar el oficio. Lo ya retenido no se entrega al acreedor: después se pide devolverlo.';

export const ANTES_DEL_ERROR_DE_REGISTRO =
  'Si ninguna planilla la aplicó, anúlela. Si ya se aplicó y nadie ha cobrado, anule primero la planilla y después la orden.';

/** El motivo debe tener de 10 a 300 letras, igual que lo exige el servidor. */
export function errorDelMotivo(motivo: string): string | null {
  const largo = motivo.trim().length;
  if (largo < LARGO_MINIMO_DEL_MOTIVO) return `Explique el motivo con al menos ${LARGO_MINIMO_DEL_MOTIVO} letras.`;
  if (largo > LARGO_MAXIMO_DEL_MOTIVO) return `El motivo lleva hasta ${LARGO_MAXIMO_DEL_MOTIVO} letras.`;
  return null;
}

export const TEXTOS_DE_CIERRE: Record<AccionDeCierre, { titulo: string; boton: string; exito: string; ayuda: string }> =
  {
    terminar: {
      titulo: 'Terminar el descuento',
      boton: 'Terminar descuento',
      exito: 'Descuento terminado.',
      ayuda: 'Por ejemplo, el juzgado levantó la orden o el acreedor informó que la deuda está pagada.',
    },
    anular: {
      titulo: 'Anular el descuento',
      boton: 'Anular descuento',
      exito: 'Descuento anulado.',
      ayuda: 'Por ejemplo: se registró por error o con datos equivocados.',
    },
  };

const AYUDA_DE_TERMINAR_CUENTA_POR_COBRAR =
  'Terminar con saldo es perdonar ese saldo al trabajador. Si devolvió el dinero, no lo termine: regístrelo con «Abonos». Si la relación termina, primero descuente el saldo en la liquidación. No lo use si la persona no recibió el dinero o si la deuda se registró por error: sería perdonarle algo que no debe, y después ya no podría devolverle lo descontado';

const ES_CUENTA_POR_COBRAR: ClaseDeDescuento[] = ['anticipo', 'deuda_con_el_patrono'];

/** En un embargo manda el juzgado: no basta lo que diga la persona o el acreedor. */
const AYUDA_DEL_EMBARGO: Record<AccionDeCierre, string> = {
  terminar:
    'Por ejemplo, el juzgado levantó la orden. No basta con que lo digan la persona o el acreedor: debe comunicarlo el juzgado.',
  anular:
    'Solo si se registró por error. Si el juzgado la levantó, use «Terminar». Si la orden existe y tiene un dato equivocado, corríjalo; si hay que registrarla de nuevo, hágalo el mismo día para no dejar de retener.',
};

const AYUDA_DEL_MOTIVO_POR_ERROR =
  'Explique qué se registró mal: por ejemplo, la orden es de otra persona o se registró dos veces. Si el juzgado la levantó, no use esta opción: elija la resolución.';

const ayudaDelEmbargo = (accion: AccionDeCierre, porErrorDeRegistro: boolean): string =>
  accion === 'terminar' && porErrorDeRegistro ? AYUDA_DEL_MOTIVO_POR_ERROR : AYUDA_DEL_EMBARGO[accion];

/** La ayuda del motivo: terminar un anticipo o una deuda con el patrono es perdonar el saldo, no una devolución. */
export function ayudaDelCierre(
  accion: AccionDeCierre,
  clase: ClaseDeDescuento | null,
  porErrorDeRegistro = false,
): string {
  if (accion === 'terminar' && clase !== null && ES_CUENTA_POR_COBRAR.includes(clase)) {
    return AYUDA_DE_TERMINAR_CUENTA_POR_COBRAR;
  }
  if (clase !== null && camposDeLaClase(clase).esEmbargo) return ayudaDelEmbargo(accion, porErrorDeRegistro);
  return TEXTOS_DE_CIERRE[accion].ayuda;
}
