import type {
  ReporteDeCobrosDirectosDto,
  ReporteDeDirectosConDineroDto,
} from '../aplicacion/casos-uso/cobros/reporte-de-cobros-directos.js';
import { columnas, dinero, fecha, siNo, texto } from './columnas-de-efectivo.js';
import { COLUMNAS_POR_REVISAR, hojasDeLaRevision, notaDeLaSalida } from './hojas-de-revision.js';
import { hojasDelGuardado, notasDeSalidas } from './hojas-del-guardado.js';
import { CONCEPTOS_DEL_DINERO, MEDIOS } from './nombres-del-efectivo.js';
import { notasDelTope } from './notas-del-tope.js';
import type { HojaDeReporte } from './excel-de-reporte-de-cartera.js';

const COLUMNAS_DE_COBRO = [
  ...fecha(['fecha', 'Fecha']),
  ...texto(['numeroImpreso', 'Recibo'], ['clienteNombre', 'Cliente'], ['medio', 'Medio'], ['registradoPor', 'Cobró']),
  ...texto(['autorizo', 'Autorizó'], ['vendio', 'Vendió'], ['clase', 'Clase']),
  ...dinero(['monto', 'Monto']),
  ...fecha(['anulado', 'Anulado']),
  ...texto(['motivo', 'Motivo'], ['anuladoPor', 'Anuló'], ['autorizadoPor', 'Autorizó la anulación']),
  ...fecha(['rechazado', 'Cheque rechazado']),
  ...texto(['motivoDelRechazo', 'Motivo del rechazo'], ['rechazadoPor', 'Registró el rechazo']),
];

const SIN_ANULAR = { fecha: null, motivo: null, anuladoPor: null, autorizadoPor: null };

const filaDeCobro = ({ anulacion, ...cobro }: ReporteDeCobrosDirectosDto['cobros'][number]) => {
  const { fecha: anulado, motivo, anuladoPor, autorizadoPor } = anulacion ?? SIN_ANULAR;
  const { fecha: rechazado = null, motivo: motivoDelRechazo = null } = cobro.rechazo ?? {};
  return {
    ...cobro,
    autorizo: quienAutorizoElCobro(cobro.autorizacion),
    ...{ vendio: cobro.vendedores.join(', '), clase: nombreDeClases(cobro.clases) },
    ...{ medio: cobro.medio && MEDIOS[cobro.medio] },
    ...{ anulado, motivo, anuladoPor, autorizadoPor, rechazado, motivoDelRechazo },
  };
};

const quienAutorizoElCobro = (autorizacion: ReporteDeCobrosDirectosDto['cobros'][number]['autorizacion']) =>
  autorizacion && `${autorizacion.autorizadoPor}${autorizacion.autoaprobada ? ' (autoaprobado)' : ''}`;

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
  medio: MEDIOS[linea.medio],
  numero: `${linea.anioDeNumero || ''}-${linea.numero}`.replace(/^-/, ''),
  usuarioDesde: autorizador?.usuarioDesde ?? null,
  dadoDeAltaPor: autorizador?.dadoDeAltaPor ?? null,
  contrasenaPuestaPorOtro: autorizador?.contrasenaPuestaPorOtro ?? null,
});

const COLUMNAS_DE_CONTADO = [
  ...fecha(['fecha', 'Fecha']),
  ...texto(['numero', 'Venta'], ['cliente', 'Cliente'], ['vendedor', 'Vendedor'], ['medio', 'Medio']),
  ...texto(['autorizo', 'Autorizó'], ['clase', 'Clase']),
  ...dinero(['monto', 'Monto']),
  ...fecha(['fechaDeAnulacion', 'Anulada']),
  ...texto(['recibioLaDevolucion', 'Devuelto a'], ['referenciaDeDevolucion', 'Referencia de la devolución']),
];

const filaDeContado = (venta: ReporteDeCobrosDirectosDto['contadoSinCaja']['ventas'][number]) => ({
  ...venta,
  autorizo: quienAutorizoElCobro(venta.autorizacion),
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
  valoresPorDepositar: 'Recibos por depositar',
};

const NOMBRES_DEL_CONTROL: Record<keyof ReporteDeCobrosDirectosDto['control'], string> = {
  cobrosAutoaprobados: 'Cobros autoaprobados',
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

/** El total del saldo único, con recibos y ventas de contado. */
const notaDeValores = ({ valoresPorDepositar, dineroGuardado: { saldoFinal } }: ReporteDeDirectosConDineroDto) =>
  `Valores por depositar: ${valoresPorDepositar} (efectivo ${saldoFinal.efectivo}, cheques ${saldoFinal.cheques})`;

function notasDeDirectos(reporte: ReporteDeDirectosConDineroDto) {
  const { desde, hasta, cuadre, control, contadoSinCaja, avisos } = reporte;
  const lineas = Object.entries(NOMBRES_DEL_CUADRE).map(
    ([clave, nombre]) => `${nombre}: ${cuadre[clave as keyof typeof cuadre]}`,
  );
  const revisar = Object.entries(NOMBRES_DEL_CONTROL).map(([clave, nombre]) => {
    const { cantidad, total } = control[clave as keyof typeof control];
    return `${nombre}: ${cantidad} por Q ${total}`;
  });
  const { total, anulado, devuelto, neto } = contadoSinCaja;
  const contado = `Ventas de contado sin caja: ${total}; anulado en el período: ${anulado}; devuelto: ${devuelto}; neto: ${neto}`;
  return [
    `Del ${desde} al ${hasta}.`,
    ...notasDelTope(reporte),
    ...avisos,
    notaDeValores(reporte),
    'Cuadre de los recibos:',
    ...lineas,
    contado,
    ...notasPorClase(reporte),
    ...revisar,
    ...notasDeSalidas(reporte),
  ];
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
      filas: [...saldo('Saldo anterior', saldoAnterior), ...movimientos, ...saldo('Saldo final', saldoFinal)].map(
        ({ concepto, medio, monto }) => ({
          concepto: CONCEPTOS_DEL_DINERO[concepto] ?? concepto,
          medio: MEDIOS[medio],
          monto,
        }),
      ),
    },
    {
      nombre: 'Depósitos por revisar',
      columnas: COLUMNAS_POR_REVISAR,
      filas: depositosPorRevisar.map((f) => ({ ...f })),
    },
  ];
};

/** «Cobrado sin caja ni banco»: cobros, anulados y rechazados de antes, devoluciones y contado sin caja; el cuadre en «Notas». */
export function hojaDeDirectos(reporte: ReporteDeDirectosConDineroDto): HojaDeReporte {
  return {
    columnas: COLUMNAS_DE_COBRO,
    filas: reporte.cobros.map(filaDeCobro),
    notas: [...notasDeDirectos(reporte), notaDeLaSalida(reporte), NOTA_DE_LO_POR_COMPROBAR],
    hojasAdicionales: [
      ...hojasDeBajas(reporte),
      ...hojasDelControl(reporte),
      ...hojasDelDinero(reporte),
      ...hojasDelGuardado(reporte),
      ...hojasDeLaRevision(reporte),
    ],
  };
}

const NOTA_DE_LO_POR_COMPROBAR =
  'La hoja «Por comprobar en el banco» es lo que está por comprobar con el estado de cuenta.';
