import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_FORMA, NOMBRES_DE_MEDIO } from '../../textos-de-cobros';
import type {
  CobroDelPeriodo,
  CobrosRealizados,
  EstadoDeCuenta,
  TotalPorConcepto,
} from '../../servicios/tipos-de-reportes-de-cartera';
import {
  cifra,
  dinero,
  fecha,
  filasDe,
  NOMBRES_DE_CLASE,
  texto,
  type FilaDeCartera,
  type TablaDeCartera,
} from './tabla-de-cartera';
import { avisoDeExcluido } from './avisos-de-cartera';

export const lineaDelPeriodo = ({ desde, hasta }: { desde: string; hasta: string }): string =>
  `Del ${formatearFecha(desde)} al ${formatearFecha(hasta)}`;

const CONCEPTOS = {
  documento: 'Documento',
  nota: 'Nota',
  sustitucion: 'Sustituido por factura',
  cobro: 'Cobro',
  retencion: 'Retención',
  cruce: 'Cruce de saldo',
  traslado: 'Abono trasladado del comprobante',
  devolucion: 'Devolución',
  ajuste: 'Diferencia menor',
  castigo: 'Castigo',
  recuperacion: 'Recuperación',
};

const COLUMNAS_DEL_ESTADO = [
  fecha('fecha', 'Fecha'),
  texto('concepto', 'Concepto'),
  texto('documento', 'Documento'),
  texto('clase', 'Clase'),
  dinero('cargo', 'Cargo'),
  dinero('abono', 'Abono'),
  dinero('saldo', 'Saldo'),
];

/** Entre el saldo anterior y el final, los movimientos; lo que no movió una columna queda en blanco. */
function filasDelEstado({ desde, hasta, lineas, saldoAnterior, saldoFinal }: EstadoDeCuenta): FilaDeCartera[] {
  const movimientos = filasDe(lineas, (linea) => ({
    fecha: linea.fecha,
    concepto: `${linea.esAnulacion ? 'Anulación de: ' : ''}${CONCEPTOS[linea.concepto]}`,
    documento: linea.documento,
    clase: NOMBRES_DE_CLASE[linea.clase],
    cargo: linea.cargo === '0.00' ? null : linea.cargo,
    abono: linea.abono === '0.00' ? null : linea.abono,
    saldo: linea.saldo,
  }));
  const extremo = (concepto: string, dia: string, saldo: string) => ({
    celdas: { fecha: dia, concepto, saldo },
    esTotal: true,
  });
  return [extremo('Saldo anterior', desde, saldoAnterior), ...movimientos, extremo('Saldo final', hasta, saldoFinal)];
}

const resumenPorClase = ({ saldoPorClase }: EstadoDeCuenta): TablaDeCartera['resumenes'] =>
  saldoPorClase
    ? [
        {
          titulo: 'Saldo final por clase',
          cifras: [cifra('Formal', saldoPorClase.formal), cifra('Control', saldoPorClase.control)],
        },
      ]
    : [];

export function tablaDeEstadoDeCuenta(estado: EstadoDeCuenta): TablaDeCartera {
  const { excluido, saldoFinal, filtros, notas } = estado;
  const fuera = excluido === null ? [] : [avisoDeExcluido(`${cifra('', excluido).valor} de saldo final`)];
  const aFavor = saldoFinal.startsWith('-') ? ['El saldo es negativo: está a favor del cliente.'] : [];
  return {
    lineas: [lineaDelPeriodo(estado), filtros],
    avisos: [...fuera, ...aFavor, ...notas],
    totales: [
      cifra('Saldo anterior', estado.saldoAnterior),
      cifra('Cargos', estado.cargos),
      cifra('Abonos', estado.abonos),
      cifra('Saldo final', saldoFinal, true),
    ],
    columnas: COLUMNAS_DEL_ESTADO,
    secciones: [{ titulo: null, filas: filasDelEstado(estado) }],
    resumenes: resumenPorClase(estado),
  };
}

const FORMAS: Record<string, string> = { ...NOMBRES_DE_FORMA, tarjeta: 'Tarjeta' };
const MEDIOS: Record<string, string> = NOMBRES_DE_MEDIO;
const ESTADOS = { vigente: 'Vigente', anulado: 'Anulado', rechazado: 'Rechazado' };

const textoDeBaja = ({ estado, fechaDeBaja, motivoDeBaja }: CobroDelPeriodo): string | null => {
  if (estado === 'vigente' || !fechaDeBaja) return null;
  const hecho = `${ESTADOS[estado]} el ${formatearFecha(fechaDeBaja)}`;
  return motivoDeBaja ? `${hecho}: ${motivoDeBaja}` : hecho;
};

const celdasDeCobro = (cobro: CobroDelPeriodo) => ({
  cliente: cobro.clienteNombre,
  numero: cobro.numero,
  fecha: cobro.fecha,
  clase: NOMBRES_DE_CLASE[cobro.clase],
  forma: FORMAS[cobro.forma] ?? cobro.forma,
  medio: cobro.medio ? (MEDIOS[cobro.medio] ?? cobro.medio) : null,
  cuenta: cobro.cuentaBancaria,
  monto: cobro.monto,
  deLaClase: cobro.deLaClase,
  retenido: cobro.retenido,
  aplicadoFormal: cobro.aplicadoFormal,
  aplicadoControl: cobro.aplicadoControl,
  devuelto: cobro.devuelto,
  baja: textoDeBaja(cobro),
});

const COLUMNAS_DE_COBROS = [
  texto('cliente', 'Cliente'),
  texto('numero', 'Recibo'),
  fecha('fecha', 'Fecha'),
  texto('clase', 'Clase'),
  texto('forma', 'Forma'),
  texto('medio', 'Medio'),
  texto('cuenta', 'Cuenta bancaria'),
  dinero('monto', 'Monto del recibo'),
  dinero('deLaClase', 'De la clase elegida'),
  dinero('retenido', 'Retenido'),
  dinero('aplicadoFormal', 'Aplicado formal'),
  dinero('aplicadoControl', 'Aplicado control'),
  dinero('devuelto', 'Devuelto'),
  texto('baja', 'Anulación o rechazo'),
];

interface Agrupado {
  titulo: string;
  totales: TotalPorConcepto[];
  nombres: Record<string, string>;
  /** Cómo se llama lo que no tiene concepto. */
  vacio: string;
}

const resumen = ({ titulo, totales, nombres, vacio }: Agrupado) => ({
  titulo,
  cifras: totales.map(({ concepto, monto }) =>
    cifra(concepto === null ? vacio : (nombres[concepto] ?? concepto), monto),
  ),
});

function resumenesDeCobros({ totales }: CobrosRealizados): TablaDeCartera['resumenes'] {
  return [
    resumen({ titulo: 'Por forma', totales: totales.porForma, nombres: FORMAS, vacio: 'Sin forma' }),
    resumen({ titulo: 'Por medio', totales: totales.porMedio, nombres: MEDIOS, vacio: 'Sin dinero' }),
    resumen({
      titulo: 'Por cuenta bancaria',
      totales: totales.porCuentaBancaria,
      nombres: {},
      vacio: 'Sin cuenta bancaria',
    }),
  ].filter(({ cifras }) => cifras.length);
}

function cifrasDeCobros({ totales }: CobrosRealizados) {
  return [
    cifra('Cobrado', totales.cobrado, true),
    cifra('Retenido', totales.retenido),
    cifra('Aplicado formal', totales.aplicadoFormal),
    cifra('Aplicado control', totales.aplicadoControl),
    cifra('Devuelto', totales.devuelto),
    cifra('A favor, recibos formales', totales.saldoAFavorFormal),
    cifra('A favor, recibos de control', totales.saldoAFavorControl),
  ];
}

export function tablaDeCobrosRealizados(reporte: CobrosRealizados): TablaDeCartera {
  const { cobros, anulados, excluido, clase, filtros, notas } = reporte;
  const fuera = excluido === null ? [] : [avisoDeExcluido(`${cifra('', excluido).valor} cobrados`)];
  return {
    lineas: [lineaDelPeriodo(reporte), filtros],
    avisos: [...fuera, ...notas],
    totales: cifrasDeCobros(reporte),
    // Sin filtro de clase, el monto del recibo ya es lo cobrado.
    columnas: COLUMNAS_DE_COBROS.filter(({ clave }) => clase !== 'todas' || clave !== 'deLaClase'),
    secciones: [
      { titulo: 'Cobrado', filas: filasDe(cobros, celdasDeCobro) },
      { titulo: 'Anulados y rechazados en el período', filas: filasDe(anulados, celdasDeCobro) },
    ].filter(({ filas }) => filas.length),
    resumenes: resumenesDeCobros(reporte),
  };
}
