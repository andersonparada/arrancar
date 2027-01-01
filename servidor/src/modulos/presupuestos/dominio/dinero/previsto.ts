import type { MedidaDeRubro, SentidoDeRubro } from '../rubro.js';
import { consumir, faltaEn, type Pieza } from './consumo.js';
import type { SobranteDeDeposito } from './depositos-de-ventas.js';
import { descontarNotas } from './notas.js';
import type { Seguimiento } from './seguimiento.js';

export type { Pieza } from './consumo.js';

/**
 * Lo previsto que todavía falta. Los sucesos (los hechos reales y lo que dice la persona: mover, «Ya se hizo», quitar)
 * se repasan en el orden en que se registraron: cada marca se aplica sobre lo que de verdad faltaba en ese momento.
 * Todo en centavos y sin IVA.
 */

export interface RubroDelDinero {
  id: string;
  nombre: string;
  orden: number;
  mide: MedidaDeRubro;
  mueveDinero: boolean;
  pagaIva: boolean;
  sentido: SentidoDeRubro | null;
  esDePlanilla: boolean;
  cuentaIds: readonly string[];
  conceptoIds: readonly string[];
}

export interface RenglonPrevisto {
  id: string;
  rubroId: string;
  mes: string;
  mesesParaPagar: number;
  centavos: number;
}

export type MedidaQueConsume = 'gasto' | 'compra' | 'inversion' | 'ingreso' | 'planilla';

export interface HechoQueConsume {
  id: string;
  /** Cuándo se registró (ISO en UTC); un documento corregido conserva el de su registro. */
  registradoEn: string;
  mes: string;
  /** Negativo en una nota que rebaja otro documento. */
  centavos: number;
  /** Lo que puede medir: una compra de inventario sin control de bodega es gasto y compra, y consume una sola vez. */
  medidas: readonly MedidaQueConsume[];
  conceptoId?: string | undefined;
  /** Compra sin marca de activo, de bodega ni de intereses. */
  sinMarcas?: boolean;
  cuentaId?: string | null | undefined;
  /** No consume lo arrastrado de meses anteriores (la cuota patronal, que puede no estar presupuestada). */
  soloDelMes?: boolean;
  /** Dinero recibido antes de la entrega (un anticipo): consume también lo de meses siguientes. */
  adelantado?: boolean;
  /** Ingreso que no es venta (intereses): consume solo el rubro sin IVA que lleve su cuenta. */
  noEsVenta?: boolean;
  /** Un depósito que es la venta misma: lo que no consuma puede ser lo que ya se marcó «Ya se hizo». */
  depositoDeVenta?: boolean;
  documentoId?: string | undefined;
  /** El documento que esta nota rebaja. */
  corrigeId?: string | null | undefined;
}

export interface EntradaDelPrevisto {
  rubros: readonly RubroDelDinero[];
  renglones: readonly RenglonPrevisto[];
  seguimientos: readonly Seguimiento[];
  hechos: readonly HechoQueConsume[];
  /** Si ya hubo gasto y sobra hasta esto en un rubro y mes, se da por terminado. */
  restoQueSeIgnora: number;
}

type Suceso = { registradoEn: string; id: string } & ({ hecho: HechoQueConsume } | { marca: Seguimiento });

const comparar = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** En el orden en que se registraron; el identificador desempata. */
function sucesosDe({ hechos, seguimientos }: EntradaDelPrevisto): Suceso[] {
  const sucesos: Suceso[] = [
    ...descontarNotas(hechos).map((hecho) => ({ registradoEn: hecho.registradoEn, id: hecho.id, hecho })),
    ...seguimientos.map((marca) => ({ registradoEn: marca.registradoEn, id: marca.id, marca })),
  ];
  return sucesos.sort((a, b) => comparar(a.registradoEn, b.registradoEn) || comparar(a.id, b.id));
}

function piezasIniciales({ renglones }: EntradaDelPrevisto): Pieza[] {
  return [...renglones]
    .sort((a, b) => comparar(a.mes, b.mes) || comparar(a.id, b.id))
    .map(({ id, rubroId, mes, mesesParaPagar, centavos }) => {
      return { renglonId: id, rubroId, mes, mesesParaPagar, pendiente: centavos, movida: false, terminada: false };
    });
}

/** Lo que un «Ya se hizo» sacó de verdad de un renglón, en `pendiente`. */
export type Hecha = Pieza & { registradoEn: string };

export interface Repaso {
  piezas: Pieza[];
  hechas: Hecha[];
  /** De cada depósito de venta, lo que no consumió nada previsto. */
  sobrantes: SobranteDeDeposito[];
}

/**
 * Saca del mes de origen lo marcado, hasta lo que ahí falte; lo movido pasa a ser una pieza de su mes nuevo y lo que
 * «Ya se hizo» sacó queda anotado.
 */
function aplicar({ piezas, hechas }: Repaso, marca: Seguimiento): void {
  const { renglonId, accion, centavos, mesOrigen, mesNuevo, registradoEn } = marca;
  const delOrigen = piezas.filter((pieza) => pieza.renglonId === renglonId && pieza.mes === mesOrigen);
  let sacado = 0;
  for (const pieza of delOrigen) {
    const quitado = Math.min(faltaEn(pieza), centavos - sacado);
    pieza.pendiente -= quitado;
    sacado += quitado;
  }
  const origen = delOrigen[0];
  if (!origen || sacado === 0) return;
  if (accion === 'ya_se_hizo') hechas.push({ ...origen, pendiente: sacado, registradoEn });
  if (accion !== 'mover') return;
  piezas.push({ ...origen, mes: mesNuevo ?? origen.mes, pendiente: sacado, movida: true, terminada: false });
}

/** Lo que falta de cada renglón, en las piezas y meses en que ahora se espera, y lo marcado como ya hecho. */
export function repasarPrevisto(entrada: EntradaDelPrevisto): Repaso {
  const repaso: Repaso = { piezas: piezasIniciales(entrada), hechas: [], sobrantes: [] };
  const reglas = { rubros: entrada.rubros, restoQueSeIgnora: entrada.restoQueSeIgnora };
  for (const suceso of sucesosDe(entrada)) {
    if ('marca' in suceso) {
      aplicar(repaso, suceso.marca);
      continue;
    }
    const sobra = consumir(repaso.piezas, suceso.hecho, reglas);
    if (suceso.hecho.depositoDeVenta && sobra > 0) repaso.sobrantes.push({ mes: suceso.hecho.mes, centavos: sobra });
  }
  return { ...repaso, piezas: repaso.piezas.filter((pieza) => faltaEn(pieza) > 0) };
}

export const loQueFalta = (entrada: EntradaDelPrevisto): Pieza[] => repasarPrevisto(entrada).piezas;
