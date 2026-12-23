import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { MEDIOS_DE_COBRO, type MedioDeCobro } from '../../../dominio/cobros/medios-del-cobro.js';
import { cobroDto, type CobroDto } from '../../dto/cobro.dto.js';
import type { FilaDeCobro, OrigenDeVentaDelCobro } from '../../puertos/puertos-de-cobros.js';
import type {
  LineaDeDevolucionDelReporte,
  SaldosDelEfectivoDirecto,
} from '../../puertos/puertos-del-efectivo-directo.js';

export interface CobroDirectoDelReporteDto extends CobroDto {
  /** Quién vendió lo que este cobro abonó. */
  vendedores: string[];
  /** Si lo abonado fue venta formal (FEL), de control, o ambas. */
  clases: Array<'formal' | 'control'>;
}

export interface DevolucionDelReporteDto extends Omit<LineaDeDevolucionDelReporte, 'montoCentavos' | 'cobroId'> {
  monto: string;
  anulada: boolean;
  /** Solo lo devuelto en efectivo baja «Valores por depositar». */
  bajaElEfectivo: boolean;
}

/** Saldo anterior + cobrado − devuelto en efectivo − depositado = «Valores por depositar» a la fecha. */
export interface CuadreDeValoresDto {
  saldoAnterior: string;
  cobrado: string;
  devueltoEnEfectivo: string;
  depositado: string;
  valoresPorDepositar: string;
}

export interface ReporteDeCobrosDirectosDto {
  desde: string;
  hasta: string;
  cobros: CobroDirectoDelReporteDto[];
  /** Lo cobrado por cada medio dentro del período. */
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
  filas: FilaDeCobro[];
  devoluciones: LineaDeDevolucionDelReporte[];
  origenes: ReadonlyMap<string, OrigenDeVentaDelCobro>;
  /** Al día anterior a `desde`. */
  antes: SaldosDelEfectivoDirecto;
  alFinal: SaldosDelEfectivoDirecto;
}

const AVISO_DE_SALDO_NEGATIVO = 'Se ha devuelto más efectivo del que queda por depositar: cuente el dinero guardado.';

function totalesDe(filas: FilaDeCobro[]) {
  const porMedio = new Map<string, number>(MEDIOS_DE_COBRO.map((medio) => [medio, 0]));
  for (const { cobro } of filas) porMedio.set(cobro.medio!, (porMedio.get(cobro.medio!) ?? 0) + cobro.montoCentavos);
  const delPeriodo = (porMedio.get('efectivo') ?? 0) + (porMedio.get('cheque') ?? 0);
  const totalesPorMedio = Object.fromEntries(
    MEDIOS_DE_COBRO.map((medio) => [medio, deCentavos(porMedio.get(medio) ?? 0)]),
  ) as Record<MedioDeCobro, string>;
  return { totalesPorMedio, delPeriodo };
}

function cuadreDe({ antes, alFinal }: DatosDelReporte, cobradoCentavos: number): CuadreDeValoresDto {
  const devuelto = alFinal.devueltoEnEfectivoCentavos - antes.devueltoEnEfectivoCentavos;
  const depositado = antes.porDepositarCentavos + cobradoCentavos - devuelto - alFinal.porDepositarCentavos;
  return {
    saldoAnterior: deCentavos(antes.porDepositarCentavos),
    cobrado: deCentavos(cobradoCentavos),
    devueltoEnEfectivo: deCentavos(devuelto),
    depositado: deCentavos(depositado),
    valoresPorDepositar: deCentavos(alFinal.porDepositarCentavos),
  };
}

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

/** El reporte «Cobrado sin caja ni banco» a partir de lo leído. */
export function armarReporteDeDirectos(
  rango: { desde: string; hasta: string },
  datos: DatosDelReporte,
): ReporteDeCobrosDirectosDto {
  const { filas, devoluciones, origenes, alFinal } = datos;
  const { totalesPorMedio, delPeriodo } = totalesDe(filas);
  return {
    ...rango,
    cobros: filas.map((fila) => ({
      ...cobroDto(fila),
      vendedores: origenes.get(fila.cobro.id)?.vendedores ?? [],
      clases: origenes.get(fila.cobro.id)?.clases ?? [],
    })),
    totalesPorMedio,
    efectivoYChequesDelPeriodo: deCentavos(delPeriodo),
    devoluciones: devoluciones.map((linea) => lineaDto(linea, origenes)),
    totalDevueltoEnEfectivo: devueltoPor(devoluciones, rango.hasta, true),
    totalDevueltoPorOtrosMedios: devueltoPor(devoluciones, rango.hasta, false),
    devueltoSinReciboPorDepositar: deCentavos(alFinal.sinReciboCentavos),
    cuadre: cuadreDe(datos, delPeriodo),
    valoresPorDepositar: deCentavos(alFinal.porDepositarCentavos),
    avisos: alFinal.porDepositarCentavos < 0 ? [AVISO_DE_SALDO_NEGATIVO] : [],
  };
}
