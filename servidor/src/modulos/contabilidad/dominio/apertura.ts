import type { RolDeCuenta, SaldosDeAuxiliares } from '../../core/contratos/contabilidad.contratos.js';

/** El rol de la cuenta contra la que se arman las aperturas de los módulos; el contador la deja en cero (§3.6). */
export const ROL_DE_LA_PUENTE: RolDeCuenta = 'puente_de_apertura';

/** Una línea de la apertura de un módulo, en centavos; el rol y la llave dicen su cuenta por los enlaces. */
export interface LineaDeApertura {
  rol: RolDeCuenta;
  llave: string | null;
  terceroId: string | null;
  debe: number;
  haber: number;
  descripcion: string;
}

/** Una cuenta de un módulo que separa su carga inicial de lo posterior; con signo (positivo = deudor). */
export interface CuentaDelDesglose {
  rol: RolDeCuenta;
  llave: string | null;
  etiqueta: string;
  cargaInicialCentavos: number;
  totalCentavos: number;
}

/** Lo que un módulo dice que había al corte, listo para armar su partida de apertura contra la puente. */
export interface AperturaDeModulo {
  /** La clave del módulo (`bancos`): es el `origen_modulo` de su partida. */
  modulo: string;
  nombreDelModulo: string;
  /** Σ de sus saldos con signo (positivo = deudor): lo que la puente lleva al otro lado. */
  saldoNetoCentavos: number;
  /** Sus líneas más la de la puente que las cuadra. */
  lineas: LineaDeApertura[];
  pendientes: string[];
  /** La carga inicial frente al total, por cuenta; `null` si el módulo no lo separa o no hubo nada posterior. */
  desglose: CuentaDelDesglose[] | null;
  /** El módulo reserva sus montos: la revisión no lo desglosa (el total y las partidas no cambian). */
  montosReservados: boolean;
  /** El módulo respondió incompleto por el alcance de quien pregunta: el mensaje por el que no se puede armar. */
  alcanceIncompleto?: string;
}

const LARGO_DE_LA_DESCRIPCION = 300;

/** El día anterior a una fecha `AAAA-MM-DD`: el corte de los saldos que piden las aperturas. */
export function diaAnterior(fecha: string): string {
  const dia = new Date(`${fecha}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() - 1);
  return dia.toISOString().slice(0, 10);
}

function lineaDeSaldo(saldo: SaldosDeAuxiliares['lineas'][number]): LineaDeApertura {
  return {
    rol: saldo.rol,
    llave: saldo.llave,
    terceroId: saldo.terceroId,
    debe: Math.max(saldo.montoCentavos, 0),
    haber: Math.max(-saldo.montoCentavos, 0),
    descripcion: saldo.etiqueta.slice(0, LARGO_DE_LA_DESCRIPCION),
  };
}

/** La línea de la puente que cuadra los saldos: del lado contrario al neto. */
function lineaDeLaPuente(netoCentavos: number): LineaDeApertura {
  return {
    rol: ROL_DE_LA_PUENTE,
    llave: null,
    terceroId: null,
    debe: Math.max(-netoCentavos, 0),
    haber: Math.max(netoCentavos, 0),
    descripcion: 'Puente de apertura',
  };
}

function desgloseDe(lineas: SaldosDeAuxiliares['lineas']): CuentaDelDesglose[] | null {
  const cuentas = lineas.flatMap(({ rol, llave, etiqueta, montoCentavos, cargaInicialCentavos }) =>
    cargaInicialCentavos === undefined || (cargaInicialCentavos === 0 && montoCentavos === 0)
      ? []
      : [{ rol, llave, etiqueta, cargaInicialCentavos, totalCentavos: montoCentavos }],
  );
  const huboPosteriores = cuentas.some((cuenta) => cuenta.totalCentavos !== cuenta.cargaInicialCentavos);
  return huboPosteriores ? cuentas : null;
}

/**
 * La apertura de un módulo a partir de su respuesta; `null` si no trae saldos distintos de cero, pendientes ni desglose.
 * Sin saldos queda con `lineas` vacías (no hay partida que armar, pero el aviso no se pierde). Los saldos en cero se
 * descartan de la partida; la puente lleva la diferencia, que casi siempre es el neto de todas.
 */
export function aperturaDeModulo(modulo: string, saldos: SaldosDeAuxiliares): AperturaDeModulo | null {
  const lineas = saldos.lineas.filter(({ montoCentavos }) => montoCentavos !== 0).map(lineaDeSaldo);
  const desglose = desgloseDe(saldos.lineas);
  const { alcanceIncompleto } = saldos;
  if (lineas.length === 0 && saldos.pendientes.length === 0 && !desglose && !alcanceIncompleto) return null;
  const neto = saldos.lineas.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
  return {
    modulo,
    nombreDelModulo: saldos.nombreDelModulo,
    saldoNetoCentavos: neto,
    lineas: neto === 0 ? lineas : [...lineas, lineaDeLaPuente(neto)],
    pendientes: saldos.pendientes,
    desglose,
    montosReservados: saldos.montosReservados ?? false,
    ...(alcanceIncompleto ? { alcanceIncompleto } : {}),
  };
}

/** Lo que hay en la puente al juntar las aperturas de los módulos con la partida del contador. */
export interface CuadreDeLaPuente {
  modulos: ReadonlyArray<
    Pick<AperturaDeModulo, 'modulo' | 'nombreDelModulo' | 'saldoNetoCentavos' | 'montosReservados'>
  >;
  /** Σ de los saldos netos de los módulos: la puente los lleva al lado contrario. */
  deLosModulosCentavos: number;
  /** Lo que el efectivo contado al iniciar sacó de la puente, fuera de los saldos de los módulos. */
  efectivoContadoCentavos: number;
  /** Debe − Haber de las líneas de la puente en la partida del contador. */
  delContadorCentavos: number;
  /** Lo que queda en la puente (Debe − Haber): cero si el contador la dejó cuadrada. */
  diferenciaCentavos: number;
  hayPartidaDelContador: boolean;
}

/** Lo que movió la puente por fuera de las aperturas de los módulos. */
export interface LoQueYaEstaEnLaPuente {
  contador: { existe: boolean; saldoEnLaPuenteCentavos: number };
  /** El efectivo contado el primer día: ya está asentado contra la puente y ningún módulo lo informa en su apertura. */
  efectivoContadoCentavos: number;
}

/**
 * La puente queda en `delContador − deLosModulos − efectivoContado`: el contador debe llevar a la puente, con su
 * partida, lo mismo que los módulos y el efectivo contado sacaron de ella. Cero = el balance de apertura cuadra con los
 * auxiliares.
 */
export function cuadreDeLaPuente(
  aperturas: readonly AperturaDeModulo[],
  { contador, efectivoContadoCentavos }: LoQueYaEstaEnLaPuente,
): CuadreDeLaPuente {
  const deLosModulos = aperturas.reduce((suma, { saldoNetoCentavos }) => suma + saldoNetoCentavos, 0);
  return {
    modulos: aperturas.map(({ modulo, nombreDelModulo, saldoNetoCentavos, montosReservados }) => ({
      modulo,
      nombreDelModulo,
      saldoNetoCentavos,
      montosReservados,
    })),
    deLosModulosCentavos: deLosModulos,
    efectivoContadoCentavos,
    delContadorCentavos: contador.saldoEnLaPuenteCentavos,
    diferenciaCentavos: contador.saldoEnLaPuenteCentavos - deLosModulos - efectivoContadoCentavos,
    hayPartidaDelContador: contador.existe,
  };
}
