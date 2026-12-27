import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { OrigenDeVentaDelCobro } from '../../puertos/puertos-de-cobros.js';
import type {
  CobroDirectoDelRango,
  ContadoSinCaja,
  DevueltoDelContado,
  DiferenciasAlDepositar,
  LineaDeDevolucionDelReporte,
  MovimientosDelEfectivoDirecto,
  SaldosDelEfectivoDirecto,
} from '../../puertos/puertos-del-efectivo-directo.js';

/**
 * Saldo anterior + cobrado − anulado y rechazado de recibos anteriores − devuelto en efectivo + devoluciones anteriores
 * anuladas − depositado + depósitos anteriores anulados = «Valores por depositar» a la fecha. Si no cierra, la diferencia se ve.
 */
export interface CuadreDeValoresDto {
  saldoAnterior: string;
  cobrado: string;
  /** Efectivo y cheques de recibos anteriores al período anulados dentro de él. */
  anuladoDeRecibosAnteriores: string;
  /** Cheques de recibos anteriores rechazados dentro del período que seguían por depositar. */
  rechazadoDeRecibosAnteriores: string;
  devueltoEnEfectivo: string;
  devolucionesAnterioresAnuladas: string;
  /** Desde los depósitos, por el monto de los recibos ligados. */
  depositado: string;
  depositosAnterioresAnulados: string;
  diferenciaPorRevisar: string;
  valoresPorDepositar: string;
}

export interface DatosDelCuadre {
  antes: SaldosDelEfectivoDirecto;
  alFinal: SaldosDelEfectivoDirecto;
  movimientos: MovimientosDelEfectivoDirecto;
  cobradoCentavos: number;
  anuladoCentavos: number;
  rechazadoCentavos: number;
}

/** Lo que debería quedar por depositar según los movimientos del período. */
function esperadoDe({ antes, movimientos: m, cobradoCentavos, anuladoCentavos, rechazadoCentavos }: DatosDelCuadre) {
  const entra = cobradoCentavos + m.devolucionesAnterioresAnuladasCentavos + m.depositosAnterioresAnuladosCentavos;
  const sale = anuladoCentavos + rechazadoCentavos + m.devueltoCentavos + m.depositadoCentavos;
  return antes.porDepositarCentavos + entra - sale;
}

export function cuadreDe(datos: DatosDelCuadre) {
  const { antes, alFinal, movimientos, cobradoCentavos, anuladoCentavos, rechazadoCentavos } = datos;
  const { depositadoCentavos, depositosAnterioresAnuladosCentavos } = movimientos;
  const { devueltoCentavos, devolucionesAnterioresAnuladasCentavos } = movimientos;
  return {
    saldoAnterior: deCentavos(antes.porDepositarCentavos),
    cobrado: deCentavos(cobradoCentavos),
    anuladoDeRecibosAnteriores: deCentavos(anuladoCentavos),
    rechazadoDeRecibosAnteriores: deCentavos(rechazadoCentavos),
    devueltoEnEfectivo: deCentavos(devueltoCentavos),
    devolucionesAnterioresAnuladas: deCentavos(devolucionesAnterioresAnuladasCentavos),
    depositado: deCentavos(depositadoCentavos),
    depositosAnterioresAnulados: deCentavos(depositosAnterioresAnuladosCentavos),
    diferenciaPorRevisar: deCentavos(alFinal.porDepositarCentavos - esperadoDe(datos)),
    valoresPorDepositar: deCentavos(alFinal.porDepositarCentavos),
  } satisfies CuadreDeValoresDto;
}

export interface VentaSinCajaDto extends Omit<ContadoSinCaja, 'montoCentavos'> {
  monto: string;
}

/** Las ventas de contado cobradas sin caja: cuentan el día del dinero y lo anulado resta en su fecha. */
export interface ContadoSinCajaDto {
  ventas: VentaSinCajaDto[];
  total: string;
  anulado: string;
  /** Lo entregado al devolver mercadería de esas ventas. */
  devuelto: string;
  neto: string;
  /** Quien lo pide no ve las ventas directas de los demás. */
  parcial: boolean;
}

export interface LoDemasDelContado {
  devueltas: readonly DevueltoDelContado[];
  parcial: boolean;
}

/** Lo devuelto en el período menos las devoluciones que se anularon en él. */
function devueltoEn(devueltas: readonly DevueltoDelContado[], { desde, hasta }: { desde: string; hasta: string }) {
  const dentro = (fecha: string | null) => fecha !== null && fecha >= desde && fecha <= hasta;
  return devueltas.reduce(
    (suma, d) => suma + (dentro(d.fecha) ? d.montoCentavos : 0) - (dentro(d.fechaDeAnulacion) ? d.montoCentavos : 0),
    0,
  );
}

export function contadoDe(
  filas: readonly ContadoSinCaja[],
  rango: { desde: string; hasta: string },
  { devueltas, parcial }: LoDemasDelContado,
): ContadoSinCajaDto {
  const { desde, hasta } = rango;
  const suma = (lista: readonly ContadoSinCaja[]) => lista.reduce((s, f) => s + f.montoCentavos, 0);
  const total = suma(filas.filter((f) => f.fecha >= desde));
  const anulado = suma(filas.filter(({ fechaDeAnulacion: f }) => f !== null && f >= desde && f <= hasta));
  const devuelto = devueltoEn(devueltas, rango);
  return {
    ventas: filas.map(({ montoCentavos, ...fila }) => ({ ...fila, monto: deCentavos(montoCentavos) })),
    total: deCentavos(total),
    anulado: deCentavos(anulado),
    devuelto: deCentavos(devuelto),
    neto: deCentavos(total - anulado - devuelto),
    parcial,
  };
}

export interface CantidadYTotalDto {
  cantidad: number;
  total: string;
}

/** Lo que el dueño revisa aparte, con cantidad y total (§24.10, punto 18). No se apaga. */
export interface ControlDeDirectosDto {
  /** Cobros y ventas de contado sin caja que pasaron del tope y autorizó quien cobró. */
  cobrosAutoaprobados: CantidadYTotalDto;
  devolucionesAutoaprobadas: CantidadYTotalDto;
  devolucionesAnuladas: CantidadYTotalDto;
  recibosAnuladosSinOtraPersona: CantidadYTotalDto;
  faltantesAlDepositar: CantidadYTotalDto;
  sobrantesAlDepositar: CantidadYTotalDto;
  devolucionesDelDueno: CantidadYTotalDto;
  /** Las vigentes del período sin la hoja firmada archivada: avisa, no bloquea. */
  sinHojaDelDueno: CantidadYTotalDto;
  sinHojaDeLosDemas: CantidadYTotalDto;
}

/** Una devolución tiene una línea por saldo del que sale: se cuenta una vez y se suman todas. */
function deDevoluciones(lineas: readonly LineaDeDevolucionDelReporte[]): CantidadYTotalDto {
  return {
    cantidad: new Set(lineas.map(({ devolucionId }) => devolucionId)).size,
    total: deCentavos(lineas.reduce((s, l) => s + l.montoCentavos, 0)),
  };
}

const conDiferencia = ({ cantidad, centavos }: { cantidad: number; centavos: number }) => ({
  cantidad,
  total: deCentavos(centavos),
});

export interface DatosDelControl {
  devoluciones: readonly LineaDeDevolucionDelReporte[];
  cobros: readonly CobroDirectoDelRango[];
  contado: readonly ContadoSinCaja[];
  diferencias: DiferenciasAlDepositar;
  rango: { desde: string; hasta: string };
}

/** Las hechas por el dueño y las que no tienen la hoja firmada, con las suyas aparte. */
function deLasHojas(devoluciones: readonly LineaDeDevolucionDelReporte[], enElRango: (fecha: string) => boolean) {
  const vigentes = devoluciones.filter((l) => enElRango(l.fecha) && !l.fechaDeAnulacion);
  const sinHoja = vigentes.filter((l) => !l.hojaArchivada);
  return {
    devolucionesDelDueno: deDevoluciones(vigentes.filter((l) => l.delDueno)),
    sinHojaDelDueno: deDevoluciones(sinHoja.filter((l) => l.delDueno)),
    sinHojaDeLosDemas: deDevoluciones(sinHoja.filter((l) => !l.delDueno)),
  };
}

/** Del período, también los que después se anularon: lo que importa es que nadie más los revisó. */
function autoaprobadosDe({ cobros, contado, rango: { desde, hasta } }: DatosDelControl): CantidadYTotalDto {
  const delDirecto = [...cobros.map((c) => ({ ...c.cobro, autorizacion: c.autorizacion })), ...contado];
  const propios = delDirecto.filter((c) => c.autorizacion?.autoaprobada && c.fecha >= desde && c.fecha <= hasta);
  return {
    cantidad: propios.length,
    total: deCentavos(propios.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0)),
  };
}

export function controlDe(datos: DatosDelControl): ControlDeDirectosDto {
  const { devoluciones, cobros, diferencias, rango } = datos;
  const { desde, hasta } = rango;
  const enElRango = (fecha: string | null | undefined) => !!fecha && fecha >= desde && fecha <= hasta;
  const solos = cobros.filter(({ anulacion: a }) => a?.sinOtraPersona && enElRango(a.fecha));
  return {
    cobrosAutoaprobados: autoaprobadosDe(datos),
    devolucionesAutoaprobadas: deDevoluciones(devoluciones.filter((l) => l.autoaprobada && enElRango(l.fecha))),
    devolucionesAnuladas: deDevoluciones(devoluciones.filter((l) => enElRango(l.fechaDeAnulacion))),
    recibosAnuladosSinOtraPersona: {
      cantidad: solos.length,
      total: deCentavos(solos.reduce((s, { cobro }) => s + cobro.montoCentavos, 0)),
    },
    faltantesAlDepositar: conDiferencia(diferencias.faltantes),
    sobrantesAlDepositar: conDiferencia(diferencias.sobrantes),
    ...deLasHojas(devoluciones, enElRango),
  };
}

export type ClaseDeLoCobrado = 'formal' | 'control';

/** Formal y control separados (§24.8-J): lo cobrado con recibo que contaba y el neto del contado sin caja. */
export type TotalesPorClaseDto = Record<ClaseDeLoCobrado, { cobros: string; contadoSinCaja: string }>;

export interface DatosPorClase {
  cobros: readonly { montoCentavos: number; origen: OrigenDeVentaDelCobro | undefined }[];
  contado: readonly ContadoSinCaja[];
  devueltas: readonly DevueltoDelContado[];
  rango: { desde: string; hasta: string };
}

/** La parte de un recibo que es de la clase: lo aplicado a ella y, si es la suya, lo que no está aplicado a ninguna. */
function parteDe(clase: ClaseDeLoCobrado, { montoCentavos, origen }: DatosPorClase['cobros'][number]): number {
  if (!origen) return 0;
  const { formal, control } = origen.aplicadoCentavos;
  const resto = origen.claseDelRecibo === clase ? montoCentavos - formal - control : 0;
  return origen.aplicadoCentavos[clase] + resto;
}

export function totalesPorClaseDe({ cobros, contado, devueltas, rango }: DatosPorClase): TotalesPorClaseDto {
  const de = (clase: ClaseDeLoCobrado) => {
    const { neto } = contadoDe(
      contado.filter((venta) => venta.clase === clase),
      rango,
      { devueltas: devueltas.filter((devuelta) => devuelta.clase === clase), parcial: false },
    );
    const cobrado = cobros.reduce((suma, cobro) => suma + parteDe(clase, cobro), 0);
    return { cobros: deCentavos(cobrado), contadoSinCaja: neto };
  };
  return { formal: de('formal'), control: de('control') };
}
