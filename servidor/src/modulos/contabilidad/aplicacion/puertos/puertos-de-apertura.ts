import type { ResultadosDeLaApertura } from '../../dominio/cierre/resultados-de-la-apertura.js';
import type { DatosDeDocumentoRegistrado } from '../../../core/contratos/libro-de-compras.contratos.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { PropositoDeSaldos, SaldosDeAuxiliares } from '../../../core/contratos/contabilidad.contratos.js';
import type { Partida } from '../../dominio/partida.js';
import type { HechoPorAnotar } from './puertos-de-hechos.js';

/** Lo que un módulo activo respondió: su clave y sus saldos. */
export interface SaldosDeUnModulo {
  /** La clave del módulo (`bancos`): queda como origen de su partida de apertura. */
  modulo: string;
  saldos: SaldosDeAuxiliares;
}

/** Los saldos que los módulos activos dicen tener a una fecha (pregunta `contabilidad.saldos_de_auxiliares`). */
export interface SaldosDeLosModulos {
  preguntar(operador: Operador, datos: { fecha: string; proposito: PropositoDeSaldos }): Promise<SaldosDeUnModulo[]>;
}

/** Los módulos instalados que la cuenta no tiene activos. */
export interface ModulosApagados {
  /** Clave → nombre visible. Mientras dure la transacción no se puede apagar otro módulo de la cuenta. */
  de(operador: Operador): Promise<ReadonlyMap<string, string>>;
}

/** La partida de apertura que escribe el contador: si la hay y lo que mueve de la puente. */
export interface PartidaDelContador {
  existe: boolean;
  /** Debe − Haber de sus líneas en la cuenta de la puente, en centavos. */
  saldoEnLaPuenteCentavos: number;
}

/** Una línea de la partida de apertura del contador, como sale al Excel. */
export interface LineaDeAperturaDelContador {
  cuentaCodigo: string;
  cuentaNombre: string;
  /** Dinero como texto con dos decimales. */
  debe: string;
  haber: string;
  terceroNit: string | null;
  descripcion: string | null;
}

/** Los terceros de la cuenta que tienen NIT (el auxiliar de una línea del Excel se escribe por su NIT). */
export interface ConsultasDeTercerosPorNit {
  listar(): Promise<Array<{ id: string; nit: string }>>;
}

/** Lecturas de las partidas de apertura. Corren dentro de la transacción en curso, con la seguridad por empresa. */
export interface ConsultasDeApertura {
  /**
   * Las partidas de apertura escritas a mano (borrador, por aprobar o contabilizada; las anuladas no cuentan) y lo que
   * mueven de la puente. Sin `cuentaDeLaPuenteId` (aún sin enlazar) el saldo es cero.
   */
  partidaDelContador(cuentaDeLaPuenteId: string | null): Promise<PartidaDelContador>;
  /** Lo que traen de ventas, gastos y resultado las partidas de apertura. */
  resultadosDeLaApertura(): Promise<ResultadosDeLaApertura>;
  /** Lo que el efectivo contado al iniciar sacó de la puente, en centavos; cero si no se contó. */
  efectivoContadoAlIniciar(): Promise<number>;
  /** Las líneas de esas mismas partidas, en el orden en que se escribieron. */
  lineasDelContador(): Promise<LineaDeAperturaDelContador[]>;
  /** Las aperturas de los módulos contabilizadas, bloqueadas hasta el fin de la transacción. */
  aperturasDeModulos(): Promise<Partida[]>;
  /** De esas claves, los módulos que tuvieron partida de apertura y ya no tienen ninguna vigente. Sin claves, `[]`. */
  modulosConLaAperturaCancelada(claves: readonly string[]): Promise<string[]>;
  /**
   * Las partidas vigentes de hechos anteriores al inicio registrados tarde (ya con la apertura armada): las automáticas
   * cuyo hecho se anotó en la fecha del inicio, aunque la partida quedara en un mes posterior, y las reversas de ellas
   * cuyo hecho también es anterior o es quitar de uso (con cualquier fecha: la apertura nueva ya trae el activo en
   * construcción). Las reversas van primero. Con su hecho; bloqueadas hasta el fin de la transacción.
   */
  registradasTarde(fechaDeInicio: string): Promise<RegistradaTarde[]>;
  /** Las altas de compras anteriores al inicio cuya partida se anuló junto con la compra: no queda partida que anular. */
  anuladasSinPartida(fechaDeInicio: string): Promise<AnuladaSinPartida[]>;
  /**
   * Los hechos anteriores al inicio cuya partida registrada tarde se anuló al cancelar la apertura, sin las compras ya
   * anuladas: al armar otra vez solo vuelven si su módulo responde.
   */
  tardiasAnuladas(): Promise<TardiaAnulada[]>;
  /** Las reversas vigentes de esas partidas, bloqueadas hasta el fin de la transacción. */
  reversasDe(partidas: readonly Partida[]): Promise<Partida[]>;
  /**
   * Las partidas vigentes de los eventos que sacan costo de la puente de compras de activos o lo devuelven, bloqueadas
   * hasta el fin de la transacción.
   */
  clasificacionesDeCompras(): Promise<Partida[]>;
  /**
   * Las partidas vigentes de los hechos que quitaron algo recogido por la apertura (la contraria y lo que se reversó con
   * ella), las reversas primero; bloqueadas hasta el fin de la transacción.
   */
  deLoRecogido(): Promise<Partida[]>;
}

/** Una partida de un hecho anterior al inicio que se contabilizó con la fecha del inicio, y ese hecho. */
export interface RegistradaTarde {
  partida: Partida;
  hecho: HechoPorAnotar;
  /** El módulo que informa ese saldo en la apertura: el de la partida o, en una compra, su destino. */
  moduloQueInforma: string;
}

/** Un hecho registrado tarde que dejó de estar en la contabilidad. */
export interface TardiaAnulada {
  eventoId: string;
  moduloQueInforma: string;
  /** Los datos del alta, si el hecho es una compra o nota del libro. */
  compra: DatosDeDocumentoRegistrado | null;
}

/** Una compra anterior al inicio, anulada sin que quedara partida: su alta ya como anterior al inicio y su anulación. */
export interface AnuladaSinPartida {
  alta: HechoPorAnotar;
  anulacionEventoId: string;
  moduloQueInforma: string;
}
