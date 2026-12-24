import { NOMBRES_DE_FORMA, NOMBRES_DE_MEDIO } from '../../textos-de-cobros';
import type { CargoParaCobrar, FormaDeCobro, MedioDeCobro } from '../../servicios/tipos-de-cobros';
import { admiteRetencion } from './retenciones-iniciales';

/** Qué tiene el usuario y la empresa para cobrar; solo decide qué se ofrece: el servidor valida siempre. */
export interface EntornoDelCobro {
  bancosActivo: boolean;
  /** Sin Libro de ventas no hay dónde guardar una retención. */
  libroDeVentasActivo: boolean;
  cajaEncendida?: boolean;
  puedeCobrarDirecto: boolean;
}

export interface OpcionDeForma {
  valor: FormaDeCobro;
  texto: string;
  /** Si la empresa la tiene pero este usuario no puede: se ve apagada y dice por qué. */
  apagada?: string;
}

export const SIN_PERMISO_DE_DIRECTO = 'Su usuario no puede anotar cobros sin caja ni banco.';

/**
 * Los medios de un cobro directo, la misma regla del servidor (§24.8-E): con la caja y Bancos no existe; con Bancos,
 * solo efectivo; con la caja y sin Bancos, todo menos efectivo; sin ninguno, todos.
 */
function mediosDelDirecto({ cajaEncendida, bancosActivo }: MediosDeLaEmpresa): MedioDeCobro[] {
  if (cajaEncendida) return bancosActivo ? [] : ['cheque', 'transferencia', 'tarjeta'];
  return bancosActivo ? ['efectivo'] : ['efectivo', 'cheque', 'transferencia', 'tarjeta'];
}

type MediosDeLaEmpresa = Pick<EntornoDelCobro, 'bancosActivo' | 'cajaEncendida'>;

function formaDirecta(entorno: EntornoDelCobro): OpcionDeForma[] {
  if (mediosDelDirecto(entorno).length === 0) return [];
  const opcion: OpcionDeForma = { valor: 'directo', texto: NOMBRES_DE_FORMA.directo };
  return [entorno.puedeCobrarDirecto ? opcion : { ...opcion, apagada: SIN_PERMISO_DE_DIRECTO }];
}

const forma = (valor: FormaDeCobro): OpcionDeForma => ({ valor, texto: NOMBRES_DE_FORMA[valor] });

/**
 * Las formas que se ven: el depósito solo con Bancos, el cobro directo cuando la empresa lo admite (apagado sin su
 * permiso) y «solo retenciones» solo con Libro de ventas. Puede no quedar ninguna. Ligar un depósito que ya está en
 * Bancos se suma cuando el servidor dé la lista de notas por ligar.
 */
export function formasDelCobro(entorno: EntornoDelCobro): OpcionDeForma[] {
  return [
    ...(entorno.bancosActivo ? [forma('deposito')] : []),
    ...formaDirecta(entorno),
    ...(entorno.libroDeVentasActivo ? [forma('solo_retenciones')] : []),
  ];
}

/** Las que de verdad se pueden usar. */
export const formasDisponibles = (entorno: EntornoDelCobro): OpcionDeForma[] =>
  formasDelCobro(entorno).filter(({ apagada }) => !apagada);

const MEDIOS_POR_FORMA: Record<FormaDeCobro, MedioDeCobro[]> = {
  deposito: ['efectivo', 'cheque', 'transferencia'],
  nota_ligada: ['efectivo', 'cheque', 'transferencia'],
  directo: ['efectivo', 'cheque', 'transferencia', 'tarjeta'],
  solo_retenciones: [],
};

/** Los medios que ofrece cada forma, por nombre; los del directo dependen de lo que tiene la empresa. */
export const mediosDeLaForma = (
  forma: FormaDeCobro,
  entorno?: MediosDeLaEmpresa,
): { valor: MedioDeCobro; texto: string }[] =>
  (forma === 'directo' && entorno ? mediosDelDirecto(entorno) : MEDIOS_POR_FORMA[forma])
    .map((valor) => ({ valor, texto: NOMBRES_DE_MEDIO[valor] }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

/** La forma con que se abre la pantalla: la primera que se ofrece, o ninguna. */
export const formaInicial = (entorno: EntornoDelCobro): FormaDeCobro | null =>
  formasDisponibles(entorno)[0]?.valor ?? null;

const EN_LA_CAJA = 'El dinero que paga un cliente se anota en Cobro en caja, con un turno abierto';

/**
 * Lo que se avisa cuando aquí no se puede anotar el dinero; si además no queda ninguna forma, el aviso reemplaza al
 * formulario. Sin Bancos la empresa siempre admite el cobro directo: lo que falta es el permiso del usuario.
 */
export function avisoDelCobro(entorno: EntornoDelCobro): string | null {
  const formas = formasDisponibles(entorno).map(({ valor }) => valor);
  if (entorno.bancosActivo || formas.includes('directo')) return null;
  const dinero = entorno.cajaEncendida ? `${EN_LA_CAJA}. ${SIN_PERMISO_DE_DIRECTO}` : SIN_PERMISO_DE_DIRECTO;
  if (formas.length > 0) return `Aquí solo puede anotar retenciones. ${dinero}`;
  return `Todavía no se pueden anotar cobros aquí. ${dinero} Tampoco se pueden descontar retenciones.`;
}

/** Con la caja encendida el cobro directo no recibe efectivo: se dice dónde anotarlo. */
export const ayudaDeEfectivo = (entorno: EntornoDelCobro, forma: FormaDeCobro): string | null =>
  forma === 'directo' && entorno.cajaEncendida ? `${EN_LA_CAJA}.` : null;

/** Con Bancos y sin Libro de ventas, por qué no salen las retenciones; solo si el cliente debe algo que las admite. */
export function ayudaDeRetenciones(entorno: EntornoDelCobro, cargos: CargoParaCobrar[]): string | null {
  if (!entorno.bancosActivo || entorno.libroDeVentasActivo || !cargos.some(admiteRetencion)) return null;
  return '¿El cliente le descontó una retención? Aquí no se puede anotar. Esa parte sigue como deuda: no la perdone como diferencia.';
}
