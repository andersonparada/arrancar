import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type { ReporteDelDineroSinDepositarDto } from '../aplicacion/casos-uso/depositos-de-efectivo/leer-depositos.js';
import type {
  ReporteDeCobrosDirectosDto,
  ReporteDeDirectosConDineroDto,
} from '../aplicacion/casos-uso/cobros/reporte-de-cobros-directos.js';
import type { HojaDeReporte } from './excel-de-reporte-de-cartera.js';

type Tipo = 'texto' | 'entero' | 'decimal' | 'fecha' | 'siNo';
const columnas = (tipo: Tipo, ...pares: [string, string][]): Columna[] =>
  pares.map(([clave, titulo]) => ({ clave, titulo, tipo, requerido: false }));
const texto = (...pares: [string, string][]) => columnas('texto', ...pares);
const dinero = (...pares: [string, string][]) => columnas('decimal', ...pares);
const fecha = (...pares: [string, string][]) => columnas('fecha', ...pares);
const siNo = (...pares: [string, string][]) => columnas('siNo', ...pares);

const COLUMNAS_DE_COBRO = [
  ...fecha(['fecha', 'Fecha']),
  ...texto(['numeroImpreso', 'Recibo'], ['clienteNombre', 'Cliente'], ['medio', 'Medio'], ['registradoPor', 'Cobró']),
  ...texto(['vendio', 'Vendió'], ['clase', 'Clase']),
  ...dinero(['monto', 'Monto']),
  ...fecha(['anulado', 'Anulado']),
  ...texto(['motivo', 'Motivo'], ['anuladoPor', 'Anuló'], ['autorizadoPor', 'Autorizó']),
  ...fecha(['rechazado', 'Cheque rechazado']),
  ...texto(['motivoDelRechazo', 'Motivo del rechazo'], ['rechazadoPor', 'Registró el rechazo']),
];

const SIN_ANULAR = { fecha: null, motivo: null, anuladoPor: null, autorizadoPor: null };

const filaDeCobro = ({ anulacion, ...cobro }: ReporteDeCobrosDirectosDto['cobros'][number]) => {
  const { fecha: anulado, motivo, anuladoPor, autorizadoPor } = anulacion ?? SIN_ANULAR;
  const { fecha: rechazado = null, motivo: motivoDelRechazo = null } = cobro.rechazo ?? {};
  return {
    ...cobro,
    ...{ vendio: cobro.vendedores.join(', '), clase: nombreDeClases(cobro.clases) },
    ...{ anulado, motivo, anuladoPor, autorizadoPor, rechazado, motivoDelRechazo },
  };
};

const CLASES = { formal: 'Formal', control: 'De control' };
const nombreDeClases = (clases: readonly (keyof typeof CLASES)[]) => clases.map((clase) => CLASES[clase]).join(' y ');

const COLUMNAS_DE_DEVOLUCION = [
  ...fecha(['fecha', 'Fecha']),
  ...texto(['numero', 'Devolución'], ['clienteNombre', 'Cliente'], ['recibo', 'Recibo de origen']),
  ...fecha(['fechaDelRecibo', 'Fecha del recibo']),
  ...texto(['clase', 'Clase']),
  ...texto(['medio', 'Medio'], ['referencia', 'Referencia'], ['motivo', 'Motivo'], ['cobradoPor', 'Cobró']),
  ...texto(['recibidoPor', 'Recibió'], ['registradoPor', 'Registró'], ['autorizadoPor', 'Autorizó']),
  ...siNo(['autoaprobada', 'Autoaprobada'], ['delDueno', 'Del dueño'], ['hojaArchivada', 'Hoja archivada']),
  ...fecha(['usuarioDesde', 'Autorizante: usuario desde']),
  ...texto(['dadoDeAltaPor', 'Autorizante: lo dio de alta']),
  ...siNo(['contrasenaPuestaPorOtro', 'Autorizante: otro le puso la contraseña (30 días)']),
  ...dinero(['monto', 'Monto']),
  ...fecha(['fechaDeAnulacion', 'Anulada']),
];

const filaDeDevolucion = ({ autorizador, ...linea }: ReporteDeCobrosDirectosDto['devoluciones'][number]) => ({
  ...linea,
  clase: nombreDeClases(linea.clases),
  numero: `${linea.anioDeNumero || ''}-${linea.numero}`.replace(/^-/, ''),
  usuarioDesde: autorizador?.usuarioDesde ?? null,
  dadoDeAltaPor: autorizador?.dadoDeAltaPor ?? null,
  contrasenaPuestaPorOtro: autorizador?.contrasenaPuestaPorOtro ?? null,
});

const COLUMNAS_DE_CONTADO = [
  ...fecha(['fecha', 'Fecha']),
  ...texto(['numero', 'Venta'], ['cliente', 'Cliente'], ['vendedor', 'Vendedor'], ['medio', 'Medio']),
  ...texto(['clase', 'Clase']),
  ...dinero(['monto', 'Monto']),
  ...fecha(['fechaDeAnulacion', 'Anulada']),
  ...texto(['recibioLaDevolucion', 'Devuelto a'], ['referenciaDeDevolucion', 'Referencia de la devolución']),
];

const filaDeContado = (venta: ReporteDeCobrosDirectosDto['contadoSinCaja']['ventas'][number]) => ({
  ...venta,
  clase: nombreDeClases([venta.clase]),
});

const COLUMNAS_DE_JUNTOS = [
  ...fecha(['fecha', 'Fecha']),
  ...texto(['clienteNombre', 'Cliente'], ['recibos', 'Recibos']),
  ...columnas('entero', ['cantidad', 'Cobros']),
  ...dinero(['total', 'Total']),
];

const NOMBRES_DEL_CUADRE: Record<keyof ReporteDeCobrosDirectosDto['cuadre'], string> = {
  saldoAnterior: 'Saldo anterior',
  cobrado: 'Cobrado en efectivo y cheques',
  anuladoDeRecibosAnteriores: 'Anulado de recibos anteriores',
  rechazadoDeRecibosAnteriores: 'Rechazado de recibos anteriores',
  devueltoEnEfectivo: 'Devuelto en efectivo',
  devolucionesAnterioresAnuladas: 'Devoluciones anteriores anuladas',
  depositado: 'Depositado',
  depositosAnterioresAnulados: 'Depósitos anteriores anulados',
  diferenciaPorRevisar: 'Diferencia por revisar',
  valoresPorDepositar: 'Valores por depositar',
};

const NOMBRES_DEL_CONTROL: Record<keyof ReporteDeCobrosDirectosDto['control'], string> = {
  devolucionesAutoaprobadas: 'Devoluciones autoaprobadas',
  devolucionesAnuladas: 'Devoluciones anuladas',
  recibosAnuladosSinOtraPersona: 'Recibos anulados sin otra persona',
  faltantesAlDepositar: 'Faltantes al depositar',
  sobrantesAlDepositar: 'Sobrantes al depositar',
  devolucionesDelDueno: 'Devoluciones hechas por el dueño sin otra persona',
  sinHojaDelDueno: 'Sin hoja firmada archivada, del dueño',
  sinHojaDeLosDemas: 'Sin hoja firmada archivada, las demás',
};

const notasPorClase = ({ totalesPorClase }: ReporteDeCobrosDirectosDto) =>
  (['formal', 'control'] as const).map((clase) => {
    const { cobros, contadoSinCaja } = totalesPorClase[clase];
    return `${CLASES[clase]}: cobros ${cobros}; contado sin caja ${contadoSinCaja}`;
  });

function notasDeDirectos(reporte: ReporteDeCobrosDirectosDto) {
  const { desde, hasta, cuadre, control, contadoSinCaja, avisos } = reporte;
  const lineas = Object.entries(NOMBRES_DEL_CUADRE).map(
    ([clave, nombre]) => `${nombre}: ${cuadre[clave as keyof typeof cuadre]}`,
  );
  const revisar = Object.entries(NOMBRES_DEL_CONTROL).map(([clave, nombre]) => {
    const { cantidad, total } = control[clave as keyof typeof control];
    return `${nombre}: ${cantidad} por Q ${total}`;
  });
  const { total, anulado, neto } = contadoSinCaja;
  const contado = `Ventas de contado sin caja: ${total}; anulado en el período: ${anulado}; neto: ${neto}`;
  return [`Del ${desde} al ${hasta}.`, ...avisos, ...lineas, contado, ...notasPorClase(reporte), ...revisar];
}

const hojasDeBajas = (reporte: ReporteDeCobrosDirectosDto) => [
  {
    nombre: 'Anulados de antes',
    columnas: COLUMNAS_DE_COBRO,
    filas: reporte.anuladosDePeriodosAnteriores.map(filaDeCobro),
  },
  {
    nombre: 'Rechazados de antes',
    columnas: COLUMNAS_DE_COBRO,
    filas: reporte.rechazadosDePeriodosAnteriores.map(filaDeCobro),
  },
];

const hojasDelControl = (reporte: ReporteDeCobrosDirectosDto) => [
  {
    nombre: 'Juntos sobre el tope',
    columnas: COLUMNAS_DE_JUNTOS,
    filas: reporte.juntosSobreElTope.map((fila) => ({ ...fila })),
  },
  { nombre: 'Devoluciones', columnas: COLUMNAS_DE_DEVOLUCION, filas: reporte.devoluciones.map(filaDeDevolucion) },
  {
    nombre: 'Contado sin caja',
    columnas: COLUMNAS_DE_CONTADO,
    filas: reporte.contadoSinCaja.ventas.map(filaDeContado),
  },
];

const hojasDelDinero = ({ dineroGuardado, depositosPorRevisar }: ReporteDeDirectosConDineroDto) => {
  const { saldoAnterior, movimientos, saldoFinal } = dineroGuardado;
  const saldo = (concepto: string, saldos: typeof saldoFinal) => [
    { concepto, medio: 'efectivo', monto: saldos.efectivo },
    { concepto, medio: 'cheque', monto: saldos.cheques },
  ];
  return [
    {
      nombre: 'Dinero guardado',
      columnas: [...texto(['concepto', 'Concepto'], ['medio', 'Medio']), ...dinero(['monto', 'Monto'])],
      filas: [...saldo('Saldo anterior', saldoAnterior), ...movimientos, ...saldo('Saldo final', saldoFinal)],
    },
    {
      nombre: 'Depósitos por revisar',
      columnas: COLUMNAS_POR_REVISAR,
      filas: depositosPorRevisar.map((f) => ({ ...f })),
    },
  ];
};

const COLUMNAS_POR_REVISAR = [
  ...fecha(['fecha', 'Fecha'], ['anotadoEl', 'Anotado el']),
  ...dinero(['total', 'Total'], ['exceso', 'De más sobre lo guardado'], ['sobreElTope', 'Anotado tarde']),
  ...texto(['motivoDeExceso', 'Motivo'], ['motivoDeCorreccion', 'Corrección'], ['registradoPor', 'Registró']),
  ...fecha(['fechaAnterior', 'Fecha anterior']),
  ...dinero(['totalAnterior', 'Total anterior']),
  ...siNo(['anulado', 'Anulado']),
];

/** «Cobrado sin caja ni banco»: cobros, anulados y rechazados de antes, devoluciones y contado sin caja; el cuadre en «Notas». */
export function hojaDeDirectos(reporte: ReporteDeDirectosConDineroDto): HojaDeReporte {
  return {
    columnas: COLUMNAS_DE_COBRO,
    filas: reporte.cobros.map(filaDeCobro),
    notas: notasDeDirectos(reporte),
    hojasAdicionales: [...hojasDeBajas(reporte), ...hojasDelControl(reporte), ...hojasDelDinero(reporte)],
  };
}

const COLUMNAS_DE_PENDIENTE = [
  ...fecha(['fecha', 'Fecha']),
  ...texto(['numeroImpreso', 'Recibo'], ['clienteNombre', 'Cliente'], ['registradoPor', 'Cobró']),
  ...columnas('entero', ['dias', 'Días sin depositar']),
  ...texto(['tramo', 'Antigüedad']),
  ...dinero(['monto', 'Monto']),
];

/** «Efectivo sin depositar», con su total por antigüedad en «Notas». */
export function hojaDePendientes(reporte: ReporteDelDineroSinDepositarDto): HojaDeReporte {
  const { hoy, recibos, total, porTramo, ventasYOtros, sinSalirEn30Dias } = reporte;
  const tramos = Object.entries(porTramo).map(([tramo, t]) => `${tramo}: ${t.cantidad} por Q ${t.total}`);
  const notas = [
    ...[`Al ${hoy}.`, `Total de recibos: ${total}`, ...tramos],
    `Ventas de contado y otros movimientos: ${ventasYOtros}`,
    `Lo que no ha salido en los últimos 30 días: ${sinSalirEn30Dias}`,
  ];
  return { columnas: COLUMNAS_DE_PENDIENTE, filas: recibos, notas };
}
