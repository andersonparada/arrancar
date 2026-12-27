import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { MEDIOS_DE_COBRO, type MedioDeCobro } from '../../../dominio/cobros/medios-del-cobro.js';
import { cobroDto, type CobroDto } from '../../dto/cobro.dto.js';
import type { OrigenDeVentaDelCobro } from '../../puertos/puertos-de-cobros.js';
import type {
  AnulacionLeida,
  AutorizacionDelDirecto,
  CobroDirectoDelRango,
  ContadoSinCaja,
  DevueltoDelContado,
  DiferenciasAlDepositar,
  LineaDeDevolucionDelReporte,
  MovimientosDelEfectivoDirecto,
  SaldosDelEfectivoDirecto,
} from '../../puertos/puertos-del-efectivo-directo.js';
import type { CambioDelTopeDirecto } from '../../puertos/puertos-de-controles.js';
import {
  contadoDe,
  controlDe,
  cuadreDe,
  type ContadoSinCajaDto,
  totalesPorClaseDe,
  type ControlDeDirectosDto,
  type CuadreDeValoresDto,
  type TotalesPorClaseDto,
} from './armar-control-de-directos.js';
import { directosQueJuntosPasan, type DirectosQueJuntosPasanDto } from './directos-juntos.js';

export type { CuadreDeValoresDto };

export interface TopeDirectoDto {
  monto: string;
  ultimoCambio: (Omit<CambioDelTopeDirecto, 'antesCentavos' | 'despuesCentavos'> & { de: string; a: string }) | null;
}

function topeDirectoDto(centavos: number, cambio: CambioDelTopeDirecto | null): TopeDirectoDto {
  if (!cambio) return { monto: deCentavos(centavos), ultimoCambio: null };
  const { antesCentavos, despuesCentavos, ...datos } = cambio;
  const ultimoCambio = { ...datos, de: deCentavos(antesCentavos), a: deCentavos(despuesCentavos) };
  return { monto: deCentavos(centavos), ultimoCambio };
}

export interface CobroDirectoDelReporteDto extends CobroDto {
  /** Quién vendió lo que este cobro abonó. */
  vendedores: string[];
  /** Si lo abonado fue venta formal (FEL), de control, o ambas. */
  clases: Array<'formal' | 'control'>;
  /** Con la fecha de anulación se marca en la lista, aunque sea posterior al período. */
  anulacion: AnulacionLeida | null;
  /** Junto a `rechazo`: quién registró que el banco devolvió el cheque. */
  rechazadoPor: string | null;
  /** Quién autorizó el cobro sobre el tope; nulo si no hizo falta. */
  autorizacion: AutorizacionDelDirecto | null;
}

export interface DevolucionDelReporteDto extends Omit<LineaDeDevolucionDelReporte, 'montoCentavos' | 'cobroId'> {
  monto: string;
  anulada: boolean;
  /** Solo lo devuelto en efectivo baja «Valores por depositar». */
  bajaElEfectivo: boolean;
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
  totalesPorClase: TotalesPorClaseDto;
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
  /** Las ventas de contado de la caja directa, que no tienen recibo ni se pueden depositar todavía (VCJ-8b). */
  contadoSinCaja: ContadoSinCajaDto;
  control: ControlDeDirectosDto;
  /** Varios del mismo cliente y día que juntos pasan del tope; se marcan, no se bloquean. */
  juntosSobreElTope: DirectosQueJuntosPasanDto[];
  /** El tope vigente y su último cambio, para que el dueño vea quién lo movió. */
  topeDirecto: TopeDirectoDto;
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
  movimientos: MovimientosDelEfectivoDirecto;
  contado: ContadoSinCaja[];
  devueltoDelContado: DevueltoDelContado[];
  diferencias: DiferenciasAlDepositar;
  /** Quien pide no ve las ventas directas de los demás. */
  parcial: boolean;
  /** El tope del cobro directo de la empresa. */
  topeCentavos: number;
  ultimoCambioDelTope: CambioDelTopeDirecto | null;
}

const AVISO_DE_DIFERENCIA = 'El cuadre no cierra: revise la diferencia.';
const AVISO_PARCIAL = 'PARCIAL: las ventas de contado sin caja solo incluyen las suyas.';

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

const porClaseDe = (
  contables: readonly CobroDirectoDelRango[],
  { origenes, contado, devueltoDelContado }: DatosDelReporte,
  rango: { desde: string; hasta: string },
) =>
  totalesPorClaseDe({
    cobros: contables.map(({ cobro }) => ({ montoCentavos: cobro.montoCentavos, origen: origenes.get(cobro.id) })),
    contado,
    devueltas: devueltoDelContado,
    rango,
  });

/** Lo del período que contaba al `hasta`, por medio y por clase. */
function cobradoDe(
  delRango: readonly CobroDirectoDelRango[],
  datos: DatosDelReporte,
  rango: { desde: string; hasta: string },
) {
  const contables = delRango.filter(({ contabaAlHasta }) => contabaAlHasta);
  const { totalesPorMedio, delPeriodo } = totalesDe(contables);
  const totalesPorClase = porClaseDe(contables, datos, rango);
  return { delPeriodo, totalesPorMedio, totalesPorClase, efectivoYChequesDelPeriodo: deCentavos(delPeriodo) };
}

const cobroDelReporte = (fila: CobroDirectoDelRango, origenes: DatosDelReporte['origenes']) => ({
  ...cobroDto(fila),
  vendedores: origenes.get(fila.cobro.id)?.vendedores ?? [],
  clases: origenes.get(fila.cobro.id)?.clases ?? [],
  anulacion: fila.anulacion,
  rechazadoPor: fila.rechazadoPor,
  autorizacion: fila.autorizacion,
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

function avisosDe({ parcial }: DatosDelReporte, cuadre: CuadreDeValoresDto): string[] {
  return [
    ...(cuadre.diferenciaPorRevisar === '0.00' ? [] : [AVISO_DE_DIFERENCIA]),
    ...(parcial ? [AVISO_PARCIAL] : []),
  ];
}

const devueltasDe = ({ devoluciones, origenes, alFinal }: DatosDelReporte, hasta: string) => ({
  devoluciones: devoluciones.map((linea) => lineaDto(linea, origenes)),
  totalDevueltoEnEfectivo: devueltoPor(devoluciones, hasta, true),
  totalDevueltoPorOtrosMedios: devueltoPor(devoluciones, hasta, false),
  devueltoSinReciboPorDepositar: deCentavos(alFinal.sinReciboCentavos),
});

/** Las filas del período y las anteriores que se dieron de baja en él, anuladas o rechazadas. */
function separar(filas: CobroDirectoDelRango[], desde: string) {
  const anteriores = filas.filter(({ cobro }) => cobro.fecha < desde);
  return {
    delRango: filas.filter(({ cobro }) => cobro.fecha >= desde),
    anulados: anteriores.filter(({ cobro }) => cobro.estado !== 'rechazado'),
    rechazados: anteriores.filter(({ cobro }) => cobro.estado === 'rechazado'),
  };
}

const bajasDe = (anulados: CobroDirectoDelRango[], rechazados: CobroDirectoDelRango[]) => ({
  anuladoCentavos: sumaDe(anulados.filter(bajaValores)),
  rechazadoCentavos: sumaDe(rechazados.filter(seguiaPorDepositar)),
});

/** El reporte «Cobrado sin caja ni banco» a partir de lo leído. */
export function armarReporteDeDirectos(
  rango: { desde: string; hasta: string },
  datos: DatosDelReporte,
): ReporteDeCobrosDirectosDto {
  const { filas, devoluciones, origenes, alFinal, diferencias } = datos;
  const { delRango, anulados, rechazados } = separar(filas, rango.desde);
  const { delPeriodo, ...cobrado } = cobradoDe(delRango, datos, rango);
  const lineas = (lista: CobroDirectoDelRango[]) => lista.map((fila) => cobroDelReporte(fila, origenes));
  const cuadre = cuadreDe({ ...datos, cobradoCentavos: delPeriodo, ...bajasDe(anulados, rechazados) });
  return {
    ...rango,
    cobros: lineas(delRango),
    anuladosDePeriodosAnteriores: lineas(anulados),
    rechazadosDePeriodosAnteriores: lineas(rechazados),
    ...cobrado,
    ...devueltasDe(datos, rango.hasta),
    cuadre,
    valoresPorDepositar: deCentavos(alFinal.porDepositarCentavos),
    contadoSinCaja: contadoDe(datos.contado, rango, { devueltas: datos.devueltoDelContado, parcial: datos.parcial }),
    control: controlDe({ devoluciones, cobros: filas, contado: datos.contado, diferencias, rango }),
    juntosSobreElTope: directosQueJuntosPasan(delRango, datos.topeCentavos),
    topeDirecto: topeDirectoDto(datos.topeCentavos, datos.ultimoCambioDelTope),
    avisos: avisosDe(datos, cuadre),
  };
}
