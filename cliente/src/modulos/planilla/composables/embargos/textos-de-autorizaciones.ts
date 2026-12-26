import { formatearCantidad, formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Autorizacion, TipoDeAutorizacion } from '../../servicios/embargos.tipos';
import { NOMBRES_DE_FORMA } from '../descuentos/nombres-de-forma';
import { NOMBRES_DE_MEDIDA } from '../descuentos/edicion-en-la-liquidacion';
import { NOMBRES_DE_ALCANCE, NOMBRES_DE_ATRASOS, NOMBRES_DE_ENTREGA, NOMBRES_DE_INICIO } from './textos-del-oficio';

export const TITULOS_DE_AUTORIZACION: Record<TipoDeAutorizacion, string> = {
  liberar: 'Pagar lo frenado',
  reasignar: 'Pasar lo retenido a otra orden',
  devolver: 'Devolver al trabajador',
  cambiar_entrega: 'Cambiar a quién se entrega',
  corregir_recepcion: 'Corregir la fecha de recepción',
  corregir_alimentos_atrasados: 'Corregir los atrasos',
  corregir_alcance: 'Corregir desde cuándo rige y qué alcanza',
  corregir_lo_que_pide: 'Corregir lo que pide la orden',
  alta_anterior: 'Confirmar una orden recibida antes que otra',
  terminar: 'Terminar la orden',
  anular: 'Anular la orden',
  quitar_autorizacion: 'Dejar sin efecto una devolución autorizada',
  terminar_por_error: 'Terminar por error de registro',
};

export const NOMBRES_DE_ESTADO_DE_AUTORIZACION: Record<Autorizacion['estado'], string> = {
  solicitada: 'Por autorizar',
  autorizada: 'Autorizada',
  rechazada: 'Rechazada',
  retirada: 'Retirada',
  sin_efecto: 'Sin efecto',
};

const EFECTOS: Record<TipoDeAutorizacion, string> = {
  liberar: 'Lo frenado se podrá pagar.',
  reasignar: 'El dinero pasará a la otra orden y se le pagará a quien la recibe.',
  devolver: 'Se podrá devolver ese dinero. Después lo registra en «Reintegros» una persona distinta de usted.',
  cambiar_entrega: 'Lo retenido se entregará como dice la columna «Queda». Compárelo con el oficio o la resolución.',
  corregir_recepcion:
    'Cambia la fecha de recepción. La planilla la usa para ordenar los embargos de la misma clase; si hay disputa, decide el juez. Compárela con la constancia de recibido.',
  corregir_alimentos_atrasados:
    'Cambia lo anotado sobre los atrasos y puede soltar dinero retenido para otra orden. Compárelo con el oficio antes de autorizar.',
  corregir_alcance:
    'Cambia lo anotado sobre desde cuándo rige la orden y qué alcanza, y puede soltar dinero retenido para otra. Compárelo con el oficio antes de autorizar.',
  corregir_lo_que_pide: 'Cambia lo que se retiene desde la próxima planilla.',
  alta_anterior:
    'Confirma que la orden se recibió en la fecha anotada, antes que otra de la persona, y la planilla usará esa fecha para ordenarlas. Compárela con la constancia de recibido.',
  terminar:
    'La orden deja de retener. Lo ya retenido no se mueve: se entrega o se devuelve según lo que ordene el juzgado.',
  anular: 'La orden queda anulada, como un error de registro. Si el juzgado la levantó, no la anule: se termina.',
  quitar_autorizacion: 'La devolución autorizada deja de valer: ese dinero no se podrá reintegrar con ella.',
  terminar_por_error:
    'La orden deja de retener y ya no cuenta frente a las demás: puede soltar dinero retenido para otra orden. Lo que retuvo esta no se entrega ni se devuelve todavía. No se puede reabrir. Si el juzgado la levantó, rechácela: se termina con la resolución.',
};

const EFECTOS_CON_MONTO: Partial<Record<TipoDeAutorizacion, (monto: string) => string>> = {
  devolver: (monto) =>
    `Se podrán devolver ${monto} a la persona. Después lo registra en «Reintegros» una persona distinta de usted.`,
  liberar: (monto) => `Se podrán pagar ${monto} que estaban frenados.`,
  reasignar: (monto) => `${monto} pasarán a la otra orden y se pagarán a quien la recibe.`,
  quitar_autorizacion: (monto) =>
    `La devolución de ${monto} deja de valer: ese dinero no se podrá reintegrar con ella.`,
};

/** Lo que pasa si se autoriza, en una frase con el monto si lo lleva. */
export function efectoDeAutorizar({ tipo, monto }: Pick<Autorizacion, 'tipo' | 'monto'>): string {
  if (!monto) return EFECTOS[tipo];
  const escrito = formatearMonto(monto);
  return EFECTOS_CON_MONTO[tipo]?.(escrito) ?? `${escrito}. ${EFECTOS[tipo]}`;
}

type Formato = (valor: unknown) => string;

const texto: Formato = (valor) => String(valor);
const dinero: Formato = (valor) => formatearMonto(valor as string);
const fecha: Formato = (valor) => formatearFecha(valor as string);
const siNo: Formato = (valor) => (valor ? 'Sí' : 'No');
const de =
  (nombres: Record<string, string>): Formato =>
  (valor) =>
    nombres[String(valor)] ?? String(valor);

const COLUMNAS: Record<string, [etiqueta: string, formato: Formato]> = {
  forma: ['Cómo se descuenta', de(NOMBRES_DE_FORMA)],
  cuota: ['Cuota', dinero],
  porcentaje: ['Porcentaje', (valor) => formatearCantidad(valor as string, '%')],
  monto_total: ['Monto total', dinero],
  fecha_de_inicio: ['Se descuenta desde', fecha],
  incluye_bonificacion: ['Alcanza la bonificación incentivo', siNo],
  alcanza_aguinaldo_y_bono14: ['Alcanza aguinaldo y Bono 14', siNo],
  en_la_liquidacion: ['En el finiquito', de(NOMBRES_DE_MEDIDA)],
  monto_en_la_liquidacion: ['Monto del finiquito', dinero],
  alcanza_indemnizacion: ['Alcanza la indemnización', siNo],
  entrega_ordenada: ['Se entrega', de(NOMBRES_DE_ENTREGA)],
  receptor_ordenado: ['Quién recibe', texto],
  cuenta_de_entrega: ['Cuenta', texto],
  fecha_de_notificacion: ['Fecha en que se recibió', fecha],
  alimentos_atrasados_desde: ['Atrasos desde', fecha],
  trae_atrasos: ['Cobra atrasos', de(NOMBRES_DE_ATRASOS)],
  monto_de_atrasos: ['Monto de atrasos', dinero],
  inicio_segun_el_oficio: ['Desde cuándo rige', de(NOMBRES_DE_INICIO)],
  rige_desde: ['Rige desde', fecha],
  alcanza_lo_retenido: ['Alcanza lo ya retenido', de(NOMBRES_DE_ALCANCE)],
};

export interface LineaDeCambio {
  etiqueta: string;
  antes: string;
  despues: string;
}

/** El antes y el después de cada dato que se pide cambiar; lo que no tiene nombre (el cierre) no se lista. */
export function lineasDelCambio(cambio: Autorizacion['cambio']): LineaDeCambio[] {
  if (!cambio) return [];
  return Object.entries(cambio.nuevo).flatMap(([columna, nuevo]) => {
    const conocida = COLUMNAS[columna];
    if (!conocida) return [];
    const [etiqueta, formato] = conocida;
    const escribir = (valor: unknown) => (valor === null || valor === undefined ? '—' : formato(valor));
    return [{ etiqueta, antes: escribir(cambio.anterior[columna]), despues: escribir(nuevo) }];
  });
}

/** Por qué quien mira no puede resolverla; `null` si sí puede. */
export function porQueNoLaResuelve(solicitud: Pick<Autorizacion, 'esMia' | 'registreLaResolucion'>): string | null {
  if (solicitud.esMia) return 'Usted la pidió: la autoriza otra persona. Puede retirarla.';
  if (solicitud.registreLaResolucion) return 'Usted registró la resolución que la sustenta: la autoriza otra persona.';
  return null;
}

const REVISE_EL_OFICIO =
  'Revisé el oficio, o confirmé que no existe, y esta persona no tiene esa orden o ya está registrada en otra';

/** La casilla que hay que marcar para autorizar; `null` si la solicitud no la lleva. */
export function casillaDeAutorizar(solicitud: Pick<Autorizacion, 'tipo' | 'cambio' | 'resolucionId'>): string | null {
  if (solicitud.tipo === 'terminar_por_error') return REVISE_EL_OFICIO;
  if (solicitud.tipo === 'liberar' || solicitud.tipo === 'reasignar') return REVISE_LA_RESOLUCION;
  const desdeNoLoDice = solicitud.cambio?.anterior.entrega_ordenada === 'no_lo_dice';
  if (solicitud.tipo !== 'cambiar_entrega' || !desdeNoLoDice || solicitud.resolucionId) return null;
  return 'Revisé el oficio y dice a quién entregar';
}

const REVISE_LA_RESOLUCION =
  'Revisé la resolución del juzgado (el original o una copia de la que llegó a la empresa) y coincide con estos datos';

export const SENAS_DE_CONTRASENA = {
  inicial: 'Autorizó con la contraseña que le pusieron al crear su usuario: confirme que de verdad fue esa persona.',
  no_consta: 'No consta quién puso la contraseña de quien autorizó.',
};

export const YA_NO_SIRVE =
  'Esta autorización ya no sirve: cambió a quién se entrega o la resolución. Pida la liberación de nuevo.';

export const AVISO_AL_RETIRAR =
  'Pida a otra persona que la rechace; si usted la retira, lo retenido mientras tanto seguirá frenado.';

export const YA_NO_HAY_QUE_DEVOLVER =
  'No se puede devolver con esta solicitud: se anuló la planilla que retuvo el dinero o hay otra orden que puede alcanzarlo.';
