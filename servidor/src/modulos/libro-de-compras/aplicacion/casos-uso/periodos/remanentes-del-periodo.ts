import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { sumarMeses } from '../../../dominio/periodo-del-libro.js';
import type { FotoDelPeriodo } from '../../../dominio/periodos/foto-del-periodo.js';
import type {
  FormularioConRemanente,
  RemanentesDeRetenciones,
  SaldosAnteriores,
} from '../../../dominio/periodos/remanentes-de-retenciones.js';
import type { RepositorioDePeriodos } from '../../puertos/puertos-de-periodos.js';
import { avisoDeSaldoFaltante } from './aviso-de-saldo-faltante.js';

export interface PedidoDeRemanenteAnterior {
  /** `AAAA-MM-01`. */
  periodo: string;
  formulario: FormularioConRemanente;
  /** Lo que el usuario escribió al declarar; solo vale si el mes previo no dejó un cierre calculado. */
  escrito?: SaldosEscritos | undefined;
  /**
   * Lo que, según lo anotado, dejaría a favor el mes previo que nadie declaró; `null` si ese mes no tiene movimientos.
   * Solo sirve para el aviso: ningún cálculo lo toma como saldo.
   */
  loAnotadoDelMesPrevio?: (() => Promise<SaldosDeInicioAnotados | null>) | undefined;
}

/** Lo que el usuario escribió: cada saldo que dejó vacío conserva el de la declaración anterior del período. */
export interface SaldosEscritos {
  retencionesCentavos?: number | undefined;
  creditoCentavos?: number | undefined;
}

/** Los dos saldos a favor del formulario, en centavos: se escriben en casillas separadas. */
export interface SaldosDeInicioAnotados {
  retencionesCentavos: number;
  creditoCentavos: number;
}

type SaldosDeInicio = Pick<SaldosAnteriores, 'retencionesCentavos' | 'creditoCentavos'>;

const centavosODesconocido = (texto: string | null | undefined): number | null =>
  texto === null || texto === undefined ? null : aCentavos(texto);

/** La foto de la última declaración o rectificación del período (las reaperturas no llevan foto), si la hay. */
async function ultimaFotoDe(periodos: RepositorioDePeriodos, periodo: string): Promise<FotoDelPeriodo | null> {
  const historial = await periodos.historial(periodo);
  return historial.filter((declaracion) => declaracion.evento !== 'reapertura').at(-1)?.foto ?? null;
}

/** El saldo guardado, o `null` si era un cero que versiones anteriores suponían en el primer mes. */
const dato = (monto: string, supuesto?: true): number | null => (supuesto ? null : aCentavos(monto));

/** Con lo que empezó el cálculo guardado en la foto; un cero supuesto no cuenta como dato. */
const saldosDelCalculo = (calculado: RemanentesDeRetenciones): SaldosDeInicio => ({
  retencionesCentavos: dato(calculado.remanenteAnterior, calculado.supuestos?.retenciones),
  creditoCentavos: dato(calculado.creditoAnterior ?? '0.00', calculado.supuestos?.credito),
});

/** Con lo que empezó la foto: el remanente que calculó o, sin ventas, los saldos iniciales que guardó (puede faltar alguno). */
export function saldosDeInicioDeLaFoto(
  foto: FotoDelPeriodo | null,
  formulario: FormularioConRemanente,
): SaldosDeInicio | null {
  const calculado = foto?.remanentes;
  if (calculado?.formulario === formulario) return saldosDelCalculo(calculado);
  const guardado = foto?.saldosIniciales;
  if (guardado?.formulario !== formulario) return null;
  return {
    retencionesCentavos: centavosODesconocido(guardado.retenciones),
    creditoCentavos: centavosODesconocido(guardado.credito),
  };
}

/**
 * El cierre CALCULADO del mes previo con el mismo formulario; los saldos iniciales de un mes sin ventas no son cierre,
 * ni lo es el de un mes que versiones anteriores calcularon con un cero supuesto.
 */
function cierreCalculado(previa: FotoDelPeriodo | null, formulario: FormularioConRemanente): SaldosDeInicio | null {
  const calculado = previa?.remanentes;
  if (calculado?.formulario !== formulario || calculado.supuestos) return null;
  return {
    retencionesCentavos: aCentavos(calculado.remanenteAlSiguiente),
    creditoCentavos: aCentavos(calculado.creditoAlSiguiente ?? '0.00'),
  };
}

const primero = (...valores: Array<number | null | undefined>): number | null =>
  valores.find((valor): valor is number => valor !== null && valor !== undefined) ?? null;

/** Lo escrito reemplaza solo el saldo que trae; el que se dejó vacío queda como estaba (o sin dato). */
function conLoEscrito(base: SaldosDeInicio | null, escrito: SaldosEscritos | undefined): SaldosDeInicio {
  return {
    retencionesCentavos: primero(escrito?.retencionesCentavos, base?.retencionesCentavos),
    creditoCentavos: primero(escrito?.creditoCentavos, base?.creditoCentavos),
  };
}

/**
 * Los saldos con que empieza el período, en este orden: (1) el cierre calculado del mes previo con el mismo formulario;
 * (2) lo que escribió el usuario, cada saldo por separado; (3) con lo que ya empezó la última declaración del mismo
 * período, para que una rectificación no lo pierda. Si algún saldo sigue sin dato queda `null` con un aviso, también en
 * el primer mes en Arrancar: la empresa puede traer remanente y nunca se supone cero.
 */
export async function remanenteAnteriorDelPeriodo(
  periodos: RepositorioDePeriodos,
  pedido: PedidoDeRemanenteAnterior,
): Promise<SaldosAnteriores> {
  const previa = await ultimaFotoDe(periodos, sumarMeses(pedido.periodo, -1));
  const cierre = cierreCalculado(previa, pedido.formulario);
  if (cierre) return cierre;
  const propia = saldosDeInicioDeLaFoto(await ultimaFotoDe(periodos, pedido.periodo), pedido.formulario);
  const saldos = conLoEscrito(propia, pedido.escrito);
  if (pedido.formulario === 'SAT-2046') saldos.creditoCentavos = 0;
  if (saldos.retencionesCentavos !== null && saldos.creditoCentavos !== null) return saldos;
  return { ...saldos, aviso: await avisoDeSaldoFaltante(periodos, pedido, previa) };
}
