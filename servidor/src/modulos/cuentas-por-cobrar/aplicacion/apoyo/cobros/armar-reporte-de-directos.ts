import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { MEDIOS_DE_COBRO, type MedioDeCobro } from '../../../dominio/cobros/medios-del-cobro.js';
import { cobroDto, type CobroDto } from '../../dto/cobro.dto.js';
import type { OrigenDeVentaDelCobro } from '../../puertos/puertos-de-cobros.js';
import type {
  AnulacionLeida,
  CobroDirectoDelRango,
  LineaDeDevolucionDelReporte,
  SaldosDelEfectivoDirecto,
} from '../../puertos/puertos-del-efectivo-directo.js';

export interface CobroDirectoDelReporteDto extends CobroDto {
  /** Quién vendió lo que este cobro abonó. */
  vendedores: string[];
  /** Si lo abonado fue venta formal (FEL), de control, o ambas. */
  clases: Array<'formal' | 'control'>;
  /** Con la fecha de anulación se marca en la lista, aunque sea posterior al período. */
  anulacion: AnulacionLeida | null;
  /** Junto a `rechazo`: quién registró que el banco devolvió el cheque. */
  rechazadoPor: string | null;
}

export interface DevolucionDelReporteDto extends Omit<LineaDeDevolucionDelReporte, 'montoCentavos' | 'cobroId'> {
  monto: string;
  anulada: boolean;
  /** Solo lo devuelto en efectivo baja «Valores por depositar». */
  bajaElEfectivo: boolean;
}

/**
 * Saldo anterior + cobrado − anulado de recibos anteriores − rechazado de recibos anteriores − devuelto en efectivo −
 * depositado = «Valores por depositar» a la fecha.
 */
export interface CuadreDeValoresDto {
  saldoAnterior: string;
  cobrado: string;
  /** Efectivo y cheques de recibos anteriores al período anulados dentro de él. */
  anuladoDeRecibosAnteriores: string;
  /** Cheques de recibos anteriores rechazados dentro del período que seguían por depositar. */
  rechazadoDeRecibosAnteriores: string;
  devueltoEnEfectivo: string;
  depositado: string;
  valoresPorDepositar: string;
}

export interface ReporteDeCobrosDirectosDto {
  desde: string;
  hasta: string;
  /** Los cobrados en el período, también los anulados y los rechazados. */
  cobros: CobroDirectoDelReporteDto[];
  /** «Anulados de períodos anteriores»: cobrados antes y anulados dentro de este. */
  anuladosDePeriodosAnteriores: CobroDirectoDelReporteDto[];
  /** «Rechazados de períodos anteriores»: cobrados antes y con el cheque rechazado dentro de este. */
  rechazadosDePeriodosAnteriores: CobroDirectoDelReporteDto[];
  /** Lo cobrado por cada medio dentro del período que contaba al `hasta`. */
  totalesPorMedio: Record<MedioDeCobro, string>;
  /** Efectivo y cheques cobrados sin caja en el período (dato aparte del saldo). */
  efectivoYChequesDelPeriodo: string;
  /** Las devoluciones ligadas (§24.8-M.2), por su fecha; las anuladas cuentan hasta el día en que se anularon. */
  devoluciones: DevolucionDelReporteDto[];
  totalDevueltoEnEfectivo: string;
  /** No baja el efectivo. */
  totalDevueltoPorOtrosMedios: string;
  /** «Devuelto en efectivo sin recibo por depositar», acumulado al `hasta`. */
  devueltoSinReciboPorDepositar: string;
  cuadre: CuadreDeValoresDto;
  /** Saldo de «Valores por depositar» al `hasta` (se pide un conteo al cierre del mes). */
  valoresPorDepositar: string;
  avisos: string[];
}

export interface DatosDelReporte {
  /** Los del período y los anteriores anulados en él. */
  filas: CobroDirectoDelRango[];
  devoluciones: LineaDeDevolucionDelReporte[];
  origenes: ReadonlyMap<string, OrigenDeVentaDelCobro>;
  /** Al día anterior a `desde`. */
  antes: SaldosDelEfectivoDirecto;
  alFinal: SaldosDelEfectivoDirecto;
}

const AVISO_DE_SALDO_NEGATIVO = 'Se ha devuelto más efectivo del que queda por depositar: cuente el dinero guardado.';

const bajaValores = ({ cobro }: CobroDirectoDelRango) => cobro.medio === 'efectivo' || cobro.medio === 'cheque';

const sumaDe = (filas: readonly CobroDirectoDelRango[]) =>
  filas.reduce((suma, { cobro }) => suma + cobro.montoCentavos, 0);

/** Lo que aún contaba en «Valores por depositar»: lo depositado antes ya salió y no se resta otra vez. */
const seguiaPorDepositar = (fila: CobroDirectoDelRango) =>
  bajaValores(fila) && fila.cobro.depositoDeEfectivoId === null;

function totalesDe(filas: CobroDirectoDelRango[]) {
  const porMedio = new Map<string, number>(MEDIOS_DE_COBRO.map((medio) => [medio, 0]));
  for (const { cobro } of filas) porMedio.set(cobro.medio!, (porMedio.get(cobro.medio!) ?? 0) + cobro.montoCentavos);
  const totalesPorMedio = Object.fromEntries(
    MEDIOS_DE_COBRO.map((medio) => [medio, deCentavos(porMedio.get(medio) ?? 0)]),
  ) as Record<MedioDeCobro, string>;
  return { totalesPorMedio, delPeriodo: sumaDe(filas.filter(bajaValores)) };
}

interface Movimientos {
  cobrado: number;
  anulado: number;
  rechazado: number;
}

function cuadreDe(
  { antes, alFinal }: DatosDelReporte,
  { cobrado, anulado, rechazado }: Movimientos,
): CuadreDeValoresDto {
  const devuelto = alFinal.devueltoEnEfectivoCentavos - antes.devueltoEnEfectivoCentavos;
  const bajas = anulado + rechazado + devuelto;
  const depositado = antes.porDepositarCentavos + cobrado - bajas - alFinal.porDepositarCentavos;
  return {
    saldoAnterior: deCentavos(antes.porDepositarCentavos),
    cobrado: deCentavos(cobrado),
    anuladoDeRecibosAnteriores: deCentavos(anulado),
    rechazadoDeRecibosAnteriores: deCentavos(rechazado),
    devueltoEnEfectivo: deCentavos(devuelto),
    depositado: deCentavos(depositado),
    valoresPorDepositar: deCentavos(alFinal.porDepositarCentavos),
  };
}

const cobroDelReporte = (fila: CobroDirectoDelRango, origenes: DatosDelReporte['origenes']) => ({
  ...cobroDto(fila),
  vendedores: origenes.get(fila.cobro.id)?.vendedores ?? [],
  clases: origenes.get(fila.cobro.id)?.clases ?? [],
  anulacion: fila.anulacion,
  rechazadoPor: fila.rechazadoPor,
});

const lineaDto = (
  { montoCentavos, cobroId, clases, ...linea }: LineaDeDevolucionDelReporte,
  origenes: DatosDelReporte['origenes'],
): DevolucionDelReporteDto => ({
  ...linea,
  clases: cobroId ? (origenes.get(cobroId)?.clases ?? []) : clases,
  monto: deCentavos(montoCentavos),
  anulada: linea.fechaDeAnulacion !== null,
  bajaElEfectivo: linea.medio === 'efectivo',
});

/** Lo vigente al `hasta`: lo anulado hasta ese día ya no suma. */
function devueltoPor(lineas: readonly LineaDeDevolucionDelReporte[], hasta: string, enEfectivo: boolean): string {
  const total = lineas
    .filter(({ fechaDeAnulacion }) => fechaDeAnulacion === null || fechaDeAnulacion > hasta)
    .filter(({ medio }) => (medio === 'efectivo') === enEfectivo)
    .reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
  return deCentavos(total);
}

function devolucionesDelReporte({ devoluciones, origenes, alFinal }: DatosDelReporte, hasta: string) {
  return {
    devoluciones: devoluciones.map((linea) => lineaDto(linea, origenes)),
    totalDevueltoEnEfectivo: devueltoPor(devoluciones, hasta, true),
    totalDevueltoPorOtrosMedios: devueltoPor(devoluciones, hasta, false),
    devueltoSinReciboPorDepositar: deCentavos(alFinal.sinReciboCentavos),
  };
}

/** Las filas del período y las anteriores que se dieron de baja en él, anuladas o rechazadas. */
function separar(filas: CobroDirectoDelRango[], desde: string) {
  const anteriores = filas.filter(({ cobro }) => cobro.fecha < desde);
  return {
    delRango: filas.filter(({ cobro }) => cobro.fecha >= desde),
    anulados: anteriores.filter(({ cobro }) => cobro.estado !== 'rechazado'),
    rechazados: anteriores.filter(({ cobro }) => cobro.estado === 'rechazado'),
  };
}

/** El reporte «Cobrado sin caja ni banco» a partir de lo leído. */
export function armarReporteDeDirectos(
  rango: { desde: string; hasta: string },
  datos: DatosDelReporte,
): ReporteDeCobrosDirectosDto {
  const { filas, origenes, alFinal } = datos;
  const { delRango, anulados, rechazados } = separar(filas, rango.desde);
  const { totalesPorMedio, delPeriodo } = totalesDe(delRango.filter(({ contabaAlHasta }) => contabaAlHasta));
  const lineas = (lista: CobroDirectoDelRango[]) => lista.map((fila) => cobroDelReporte(fila, origenes));
  return {
    ...rango,
    cobros: lineas(delRango),
    anuladosDePeriodosAnteriores: lineas(anulados),
    rechazadosDePeriodosAnteriores: lineas(rechazados),
    totalesPorMedio,
    efectivoYChequesDelPeriodo: deCentavos(delPeriodo),
    ...devolucionesDelReporte(datos, rango.hasta),
    cuadre: cuadreDe(datos, {
      cobrado: delPeriodo,
      anulado: sumaDe(anulados.filter(bajaValores)),
      rechazado: sumaDe(rechazados.filter(seguiaPorDepositar)),
    }),
    valoresPorDepositar: deCentavos(alFinal.porDepositarCentavos),
    avisos: alFinal.porDepositarCentavos < 0 ? [AVISO_DE_SALDO_NEGATIVO] : [],
  };
}
