import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_FORMA, NOMBRES_DE_MEDIO } from '../../textos-de-cobros';
import type {
  CobroDelPeriodo,
  CobrosRealizados,
  CuentaDeApertura,
  FilaDeApertura,
  TotalPorConcepto,
} from '../../servicios/tipos-de-reportes-de-cartera';
import { cifra, dinero, fecha, filasDe, NOMBRES_DE_CLASE, texto, type TablaDeCartera } from './tabla-de-cartera';
import { avisoDeExcluido } from './avisos-de-cartera';
import { lineaDelPeriodo } from './linea-del-periodo';

const FORMAS: Record<string, string> = { ...NOMBRES_DE_FORMA, tarjeta: 'Tarjeta' };
const MEDIOS: Record<string, string> = NOMBRES_DE_MEDIO;
const ESTADOS = { vigente: 'Vigente', anulado: 'Anulado', rechazado: 'Rechazado' };

type Baja = Pick<CobroDelPeriodo, 'estado' | 'fechaDeBaja' | 'motivoDeBaja'>;

const textoDeBaja = ({ estado, fechaDeBaja, motivoDeBaja }: Baja): string | null => {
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

const COLUMNAS_DE_APERTURA = [
  texto('cliente', 'Cliente'),
  texto('numero', 'Número interno'),
  fecha('fecha', 'Fecha'),
  texto('documentos', 'Documentos'),
  texto('clase', 'Clase'),
  dinero('monto', 'Monto'),
  texto('motivo', 'Motivo'),
  texto('registradoPor', 'Registrada por'),
  texto('estado', 'Estado'),
];

const estadoDeApertura = (fila: FilaDeApertura): string => {
  const baja = textoDeBaja(fila);
  if (!baja) return ESTADOS[fila.estado];
  return fila.suma ? baja : `${baja} (no suma)`;
};

/** «Dado por cobrado con la cuenta de apertura»: no es dinero cobrado y no entra en ningún total del reporte. */
function seccionDeApertura({ filas, total, enOtraClase, notas }: CuentaDeApertura): TablaDeCartera['aparte'] {
  const otra =
    enOtraClase === null ? [] : [`En la otra clase quedaron ${cifra('', enOtraClase).valor}, que este filtro no suma.`];
  return {
    titulo: `Dado por cobrado con la cuenta de apertura (sin dinero): ${cifra('', total).valor}`,
    notas: [...otra, ...notas],
    columnas: COLUMNAS_DE_APERTURA,
    filas: filasDe(filas, (fila) => ({
      cliente: fila.clienteNombre,
      numero: fila.numero,
      fecha: fila.fecha,
      documentos: fila.documentos,
      clase: NOMBRES_DE_CLASE[fila.clase],
      monto: fila.monto,
      motivo: fila.motivo,
      registradoPor: fila.registradoPor,
      estado: estadoDeApertura(fila),
    })),
  };
}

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

const notaDeLoDevuelto = ({ totales }: CobrosRealizados): string[] =>
  totales.devueltoDeCheques === '0.00'
    ? []
    : [
        `De lo cobrado, ${cifra('', totales.devueltoDeCheques).valor} es «Devuelto de cheques rechazados»: no es una venta.`,
      ];

export function tablaDeCobrosRealizados(reporte: CobrosRealizados): TablaDeCartera {
  const { cobros, anulados, excluido, clase, filtros, notas, apertura } = reporte;
  const fuera = excluido === null ? [] : [avisoDeExcluido(`${cifra('', excluido).valor} cobrados`)];
  return {
    lineas: [lineaDelPeriodo(reporte), filtros],
    avisos: [...fuera, ...notas, ...notaDeLoDevuelto(reporte)],
    totales: cifrasDeCobros(reporte),
    // Sin filtro de clase, el monto del recibo ya es lo cobrado.
    columnas: COLUMNAS_DE_COBROS.filter(({ clave }) => clase !== 'todas' || clave !== 'deLaClase'),
    secciones: [
      { titulo: 'Cobrado', filas: filasDe(cobros, celdasDeCobro) },
      { titulo: 'Anulados y rechazados en el período', filas: filasDe(anulados, celdasDeCobro) },
    ].filter(({ filas }) => filas.length),
    resumenes: resumenesDeCobros(reporte),
    ...(apertura ? { aparte: seccionDeApertura(apertura) } : {}),
  };
}
