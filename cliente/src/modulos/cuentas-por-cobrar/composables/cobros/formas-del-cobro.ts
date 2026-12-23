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
  /** Hay forma de conseguir la autorización de una segunda persona (VCJ-3b); sin ella, sobre el tope el servidor rechaza. */
  hayAutorizacionDeCaja?: boolean;
}

export interface OpcionDeForma {
  valor: FormaDeCobro;
  texto: string;
}

/**
 * Las formas que se ofrecen: el depósito solo con Bancos, el cobro directo solo con su permiso y cuando exista cómo obtener la autorización de la segunda persona, y «solo retenciones»
 * solo con Libro de ventas. Puede no quedar ninguna. Ligar un depósito que ya está en Bancos se suma cuando el servidor dé la lista de notas por ligar.
 */
export function formasDisponibles({
  bancosActivo,
  libroDeVentasActivo,
  puedeCobrarDirecto,
  hayAutorizacionDeCaja = false,
}: EntornoDelCobro): OpcionDeForma[] {
  const formas: FormaDeCobro[] = [];
  if (bancosActivo) formas.push('deposito');
  if (puedeCobrarDirecto && hayAutorizacionDeCaja) formas.push('directo');
  if (libroDeVentasActivo) formas.push('solo_retenciones');
  return formas.map((valor) => ({ valor, texto: NOMBRES_DE_FORMA[valor] }));
}

const MEDIOS_POR_FORMA: Record<FormaDeCobro, MedioDeCobro[]> = {
  deposito: ['efectivo', 'cheque', 'transferencia'],
  nota_ligada: ['efectivo', 'cheque', 'transferencia'],
  directo: ['efectivo', 'cheque', 'transferencia', 'tarjeta'],
  solo_retenciones: [],
};

/** Los medios que ofrece cada forma, por nombre; si el servidor no admite uno en esta empresa, lo dice al registrar. */
export const mediosDeLaForma = (forma: FormaDeCobro): { valor: MedioDeCobro; texto: string }[] =>
  MEDIOS_POR_FORMA[forma]
    .map((valor) => ({ valor, texto: NOMBRES_DE_MEDIO[valor] }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

/** La forma con que se abre la pantalla: la primera que se ofrece, o ninguna. */
export const formaInicial = (entorno: EntornoDelCobro): FormaDeCobro | null =>
  formasDisponibles(entorno)[0]?.valor ?? null;

const SIN_BANCOS = 'Para anotar el dinero que paga un cliente hace falta el módulo Bancos';
const EN_LA_CAJA = 'El dinero que paga un cliente se anota en Cobro en caja, con un turno abierto';

/**
 * Lo que se avisa cuando aquí no se puede anotar el dinero; si además no queda ninguna forma, el aviso reemplaza al
 * formulario.
 */
export function avisoDelCobro(entorno: EntornoDelCobro): string | null {
  const formas = formasDisponibles(entorno).map(({ valor }) => valor);
  if (entorno.bancosActivo || formas.includes('directo')) return null;
  const dinero = entorno.cajaEncendida ? EN_LA_CAJA : SIN_BANCOS;
  if (formas.length > 0) return `Aquí solo puede anotar retenciones. ${dinero}.`;
  const retencion = entorno.cajaEncendida
    ? '. Para descontar una retención hace falta el módulo Libro de ventas'
    : '; para descontar una retención, Libro de ventas';
  return `Todavía no se pueden anotar cobros aquí. ${dinero}${retencion}.`;
}

/** Con Bancos y sin Libro de ventas, por qué no salen las retenciones; solo si el cliente debe algo que las admite. */
export function ayudaDeRetenciones(entorno: EntornoDelCobro, cargos: CargoParaCobrar[]): string | null {
  if (!entorno.bancosActivo || entorno.libroDeVentasActivo || !cargos.some(admiteRetencion)) return null;
  return '¿El cliente le descontó una retención? Para anotarla hace falta el módulo Libro de ventas. Mientras tanto, esa parte sigue como deuda: no la perdone como diferencia.';
}
