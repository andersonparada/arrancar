import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { PDF_O_FOTO, problemaDelDocumento } from '@/modulos/core/utilidades/documentos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  Castigo,
  CausaDeCastigo,
  PropuestaDeCastigo,
  SolicitudDeCastigo,
  SolicitudDeRecuperacion,
} from '../../servicios/tipos-de-castigos';
import { fechaDeHoy } from '../reglas-de-acciones';
import type { DocumentoPorCobrar } from '../../servicios/tipos';

export const NOMBRES_DE_CAUSA: Record<CausaDeCastigo, string> = {
  cobro_judicial: 'Cobro judicial',
  gestion_agotada: 'Gestión de cobro agotada',
  insolvencia: 'Insolvencia del cliente',
  otra: 'Otra',
  prescripcion: 'Prescripción',
};

export const OPCIONES_DE_CAUSA: { valor: CausaDeCastigo | ''; texto: string }[] = [
  { valor: '', texto: 'Elija la causa' },
  ...Object.entries(NOMBRES_DE_CAUSA)
    .map(([valor, texto]) => ({ valor: valor as CausaDeCastigo, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
];

export interface EdicionDeCastigo {
  monto: string;
  causa: CausaDeCastigo | '';
  motivo: string;
  respaldo: string;
  /** Vacía es hoy. */
  fecha: string;
  archivo: File | null;
}

export interface EdicionDeRecuperacion {
  monto: string;
  motivo: string;
  /** Propone hoy; vacía también es hoy. */
  fecha: string;
}

type Errores = Record<string, string>;

const centavosDe = (monto: string): number => aCentavos(monto) ?? 0;
const dinero = (centavos: number): string => formatearMonto(centavosATexto(centavos));
const quitarVacios = (errores: Record<string, string | undefined>): Errores =>
  Object.fromEntries(Object.entries(errores).filter(([, error]) => error)) as Errores;

/** Solo un cargo vigente que todavía debe algo se puede castigar; el servidor lo vuelve a comprobar. */
export const sePuedeCastigar = ({
  clase,
  estado,
  saldo,
}: Pick<DocumentoPorCobrar, 'clase' | 'estado' | 'saldo'>): boolean =>
  clase === 'cargo' && estado === 'vigente' && centavosDe(saldo) > 0;

/** La ventana abre con todo lo que se debe. */
export const castigoNuevo = (saldo: string): EdicionDeCastigo => ({
  monto: saldo,
  causa: '',
  motivo: '',
  respaldo: '',
  fecha: '',
  archivo: null,
});

function errorDelMonto(monto: string, maximo: number, sobra: string): string | undefined {
  const centavos = aCentavos(monto);
  if (centavos === null || centavos <= 0) return 'Escriba un monto mayor que cero, con hasta dos decimales.';
  return centavos > maximo ? `${sobra} ${dinero(maximo)}.` : undefined;
}

const errorDeFecha = (fecha: string, minima: string, motivo?: string): string | undefined =>
  fecha && fecha < minima ? (motivo ?? `No puede ser antes del ${formatearFecha(minima)}.`) : undefined;

const errorDeTexto = (texto: string, falta: string): string | undefined => (texto.trim() ? undefined : falta);

export const FECHA_FUTURA = 'La fecha del castigo no puede ser futura.';
export const SIN_REVISAR_EL_REGIMEN = 'No se pudo revisar el régimen de ISR para esta fecha.';

/** Cómo va la propuesta respecto de lo escrito: al día, pidiéndose de nuevo o sin respuesta. */
export type Revision = 'al_dia' | 'revisando' | 'fallida';

/** Lo que se ve mal en la fecha sin esperar a enviar; la mínima solo cuenta si la propuesta está al día. */
export function errorDeLaFechaDelCastigo(
  fecha: string,
  propuesta: PropuestaDeCastigo,
  { revision = 'al_dia', hoy = fechaDeHoy() }: { revision?: Revision; hoy?: string } = {},
): string | undefined {
  if (fecha > hoy) return FECHA_FUTURA;
  if (revision !== 'al_dia') return undefined;
  return errorDeFecha(fecha, propuesta.fechaMinima, propuesta.motivoDeFechaMinima);
}

/** Lo que se advierte: con la fecha mal o mientras se revisa, ningún aviso de ISR; nunca el de otra fecha. */
export function avisosVisibles(propuesta: PropuestaDeCastigo, revision: Revision, errorDeLaFecha?: string): string[] {
  const { avisos, avisoDeIsr } = propuesta;
  if (avisoDeIsr === null || errorDeLaFecha || revision === 'revisando') return avisos;
  return [...avisos, revision === 'fallida' ? SIN_REVISAR_EL_REGIMEN : avisoDeIsr];
}

export function erroresDelCastigo(
  edicion: EdicionDeCastigo,
  propuesta: PropuestaDeCastigo,
  opciones: { revision?: Revision; hoy?: string } = {},
): Errores {
  const { monto, causa, motivo, respaldo, fecha, archivo } = edicion;
  return quitarVacios({
    monto: errorDelMonto(monto, centavosDe(propuesta.saldo), 'No puede pasar de lo que se debe:'),
    causa: causa ? undefined : 'Elija por qué se da por incobrable.',
    motivo: errorDeTexto(motivo, 'Escriba qué pasó: queda registrado en la auditoría.'),
    respaldo: errorDeTexto(respaldo, 'Diga qué documento lo respalda (cartas de cobro, demanda, acta…).'),
    fecha: errorDeLaFechaDelCastigo(fecha, propuesta, opciones),
    archivo: archivo ? (problemaDelDocumento(archivo, PDF_O_FOTO) ?? undefined) : undefined,
  });
}

export const solicitudDeCastigo = (cargoId: string, edicion: EdicionDeCastigo): SolicitudDeCastigo => ({
  cargoId,
  monto: edicion.monto.trim(),
  causa: edicion.causa as CausaDeCastigo,
  motivo: edicion.motivo.trim(),
  respaldo: edicion.respaldo.trim(),
  ...(edicion.fecha ? { fecha: edicion.fecha } : {}),
});

/** Lo que va a pasar al castigar, con lo escrito hasta ahora. */
export function resumenDelCastigo(propuesta: PropuestaDeCastigo, monto: string): string {
  const centavos = centavosDe(monto);
  const queda = centavosDe(propuesta.saldo) - centavos;
  const inicio = `${propuesta.documento} de ${propuesta.clienteNombre} debe ${formatearMonto(propuesta.saldo)}.`;
  if (centavos <= 0 || queda < 0) return inicio;
  return `${inicio} Al castigar ${dinero(centavos)} quedará debiendo ${dinero(queda)}. No entra dinero.`;
}

export const disponibleParaRecuperar = ({ monto, recuperado }: Pick<Castigo, 'monto' | 'recuperado'>): number =>
  Math.max(centavosDe(monto) - centavosDe(recuperado), 0);

export const recuperacionNueva = (
  castigo: Pick<Castigo, 'monto' | 'recuperado'>,
  hoy: string = fechaDeHoy(),
): EdicionDeRecuperacion => ({
  monto: centavosATexto(disponibleParaRecuperar(castigo)),
  motivo: '',
  fecha: hoy,
});

/** El monto para el que se pide de nuevo la propuesta: solo uno que se pueda castigar. */
export function montoParaProponer(monto: string, saldo: string): string | null {
  const centavos = centavosDe(monto);
  return centavos > 0 && centavos <= centavosDe(saldo) ? monto.trim() : null;
}

/** El aviso del servidor manda a registrar el régimen al editar la empresa: la pantalla pone el enlace. */
export const pideRegistrarElRegimen = (avisos: readonly string[]): boolean =>
  avisos.some((aviso) => aviso.includes('Regístrelo al editar la empresa'));

export function erroresDeLaRecuperacion(
  { monto, motivo, fecha }: EdicionDeRecuperacion,
  castigo: Pick<Castigo, 'monto' | 'recuperado' | 'fecha'>,
): Errores {
  return quitarVacios({
    monto: errorDelMonto(monto, disponibleParaRecuperar(castigo), 'De este castigo solo falta por recuperar'),
    motivo: errorDeTexto(motivo, 'Escriba por qué se recupera: queda registrado.'),
    fecha: errorDeFecha(fecha, castigo.fecha),
  });
}

export const solicitudDeRecuperacion = (edicion: EdicionDeRecuperacion): SolicitudDeRecuperacion => ({
  monto: edicion.monto.trim(),
  motivo: edicion.motivo.trim(),
  ...(edicion.fecha ? { fecha: edicion.fecha } : {}),
});

export const resumenDeRecuperar = (castigo: Castigo, monto: string): string =>
  `${castigo.documento} de ${castigo.clienteNombre} volverá a deber ${dinero(centavosDe(monto))}; después se cobra como cualquier otra deuda. Esto no anota dinero recibido.`;
