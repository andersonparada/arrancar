import type { CastigosDto, CobrosRealizadosDto } from '../aplicacion/dto/reportes-de-cartera-del-periodo.dto.js';
import type { EstadoDeCuentaDto } from '../aplicacion/dto/reportes-de-cartera.dto.js';
import { NOMBRES_DE_REGIMEN } from '../dominio/avisos-de-castigo.js';
import { NOMBRES_DE_CAUSA, type CausaDeCastigo } from '../dominio/causas-de-castigo.js';
import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import { columnasDelCliente, conClase, dinero, fecha, notasDelReporte, texto } from './columnas-de-cartera.js';
import type { HojaDeReporte } from './excel-de-reporte-de-cartera.js';

const CONCEPTOS = {
  documento: 'Documento',
  nota: 'Nota',
  sustitucion: 'Sustituido por factura',
  cobro: 'Cobro',
  apertura: 'Cuenta de apertura (sin dinero)',
  compensacion: 'Compensación',
  rechazo: 'Cheque rechazado',
  retencion: 'Retención',
  cruce: 'Cruce de saldo',
  traslado: 'Abono trasladado del comprobante',
  devolucion: 'Devolución',
  ajuste: 'Diferencia menor',
  castigo: 'Castigo',
  recuperacion: 'Recuperación',
};

const causaEnPalabras = (causa: string): string => NOMBRES_DE_CAUSA[causa as CausaDeCastigo] ?? causa;

const NOTA_DE_PARES =
  'Los renglones «Cruce de saldo» y «Abono trasladado del comprobante» pasan dinero de una clase a otra: no son dinero nuevo.';

function notasDelEstado(estado: EstadoDeCuentaDto): string[] {
  const { desde, hasta, clase, saldoAnterior, saldoFinal, saldoPorClase, excluido } = estado;
  const fuera = excluido === null ? null : `Q ${excluido} de saldo final`;
  const porClase = saldoPorClase
    ? [`Saldo final: formal Q ${saldoPorClase.formal}, control Q ${saldoPorClase.control}.`]
    : [];
  return [
    ...notasDelReporte(`Del ${desde} al ${hasta}.`, estado, fuera),
    `Saldo anterior: Q ${saldoAnterior}. Saldo final: Q ${saldoFinal} (negativo: a favor del cliente).`,
    ...porClase,
    ...(clase === 'todas' && saldoPorClase ? [NOTA_DE_PARES] : []),
  ];
}

export function hojaDeEstadoDeCuenta(estado: EstadoDeCuentaDto): HojaDeReporte {
  return {
    columnas: [
      fecha('fecha', 'Fecha'),
      texto('concepto', 'Concepto'),
      texto('documento', 'Documento'),
      texto('clase', 'Clase'),
      dinero('cargo', 'Cargo'),
      dinero('abono', 'Abono'),
      dinero('saldo', 'Saldo'),
    ],
    filas: estado.lineas.map((linea) => ({
      ...conClase(linea),
      concepto: `${linea.esAnulacion && linea.concepto !== 'rechazo' ? 'Anulación de: ' : ''}${CONCEPTOS[linea.concepto]}`,
    })),
    notas: notasDelEstado(estado),
  };
}

const COLUMNAS_DE_COBROS: Columna[] = [
  texto('seccion', 'Sección'),
  fecha('fecha', 'Fecha'),
  texto('numero', 'Recibo'),
  ...columnasDelCliente,
  texto('clase', 'Clase'),
  texto('forma', 'Forma'),
  texto('medio', 'Medio'),
  texto('cuentaBancaria', 'Cuenta bancaria'),
  dinero('monto', 'Monto del recibo'),
  dinero('deLaClase', 'De la clase elegida'),
  dinero('retenido', 'Retenido'),
  dinero('aplicadoFormal', 'Aplicado formal'),
  dinero('aplicadoControl', 'Aplicado control'),
  dinero('devuelto', 'Devuelto'),
  texto('estado', 'Estado'),
  fecha('fechaDeBaja', 'Anulado o rechazado el'),
  texto('motivoDeBaja', 'Motivo'),
];

const COLUMNAS_DE_CASTIGOS: Columna[] = [
  fecha('fecha', 'Fecha'),
  texto('tipo', 'Tipo'),
  texto('numero', 'Castigo'),
  ...columnasDelCliente,
  texto('clase', 'Clase'),
  texto('documento', 'Documento'),
  texto('causa', 'Causa'),
  texto('regimenIsr', 'Régimen de ISR'),
  dinero('monto', 'Monto'),
  texto('motivo', 'Motivo'),
  texto('respaldo', 'Respaldo'),
  fecha('fechaDeAnulacion', 'Anulado el'),
];

const ESTADOS = { vigente: 'Vigente', anulado: 'Anulado', rechazado: 'Rechazado' };

const COLUMNAS_DE_APERTURA: Columna[] = [
  fecha('fecha', 'Fecha'),
  texto('numero', 'Número interno'),
  ...columnasDelCliente,
  texto('documentos', 'Documentos'),
  texto('clase', 'Clase'),
  dinero('monto', 'Monto'),
  texto('motivo', 'Motivo'),
  texto('registradoPor', 'Registrada por'),
  texto('estado', 'Estado'),
];

type Apertura = NonNullable<CobrosRealizadosDto['apertura']>;

function estadoDeApertura({ estado, fechaDeBaja, motivoDeBaja, suma }: Apertura['filas'][number]): string {
  if (estado === 'vigente') return ESTADOS.vigente;
  const porque = motivoDeBaja ? `: ${motivoDeBaja}` : '';
  return `${ESTADOS[estado]} el ${fechaDeBaja}${porque}${suma ? '' : ' (no suma)'}`;
}

function notasDeApertura({ total, enOtraClase, notas }: Apertura): string[] {
  const otra = enOtraClase === null ? [] : [`En la otra clase quedaron Q ${enOtraClase}, que este filtro no suma.`];
  return [`Dado por cobrado con la cuenta de apertura (sin dinero): Q ${total}.`, ...otra, ...notas];
}

/** La cuenta de apertura va en su propia hoja: no se mezcla con las filas de lo cobrado. */
const hojaDeApertura = ({ filas }: Apertura) => ({
  nombre: 'Cuenta de apertura',
  columnas: COLUMNAS_DE_APERTURA,
  filas: filas.map((fila) => ({ ...conClase(fila), estado: estadoDeApertura(fila) })),
});

export function hojaDeCobrosRealizados(reporte: CobrosRealizadosDto): HojaDeReporte {
  const { cobros, anulados, totales, desde, hasta, clase, excluido, apertura } = reporte;
  const filaDe = (seccion: string) => (cobro: CobrosRealizadosDto['cobros'][number]) => ({
    ...conClase(cobro),
    seccion,
    estado: ESTADOS[cobro.estado],
  });
  return {
    // Sin filtro de clase, el monto del recibo ya es lo cobrado.
    columnas: COLUMNAS_DE_COBROS.filter(({ clave }) => clase !== 'todas' || clave !== 'deLaClase'),
    filas: [...cobros.map(filaDe('Cobrado')), ...anulados.map(filaDe('Anulados y rechazados'))],
    notas: [
      ...notasDelReporte(`Del ${desde} al ${hasta}.`, reporte, excluido === null ? null : `Q ${excluido} cobrados`),
      `Cobrado: Q ${totales.cobrado}.`,
      ...(totales.devueltoDeCheques === '0.00'
        ? []
        : [`De lo cobrado, Q ${totales.devueltoDeCheques} es «Devuelto de cheques rechazados»: no es una venta.`]),
      `Aplicado a documentos formales Q ${totales.aplicadoFormal} y de control Q ${totales.aplicadoControl}.`,
      `Saldo a favor por clase de recibo: formal Q ${totales.saldoAFavorFormal}, control Q ${totales.saldoAFavorControl}.`,
      ...(apertura ? notasDeApertura(apertura) : []),
    ],
    hojasAdicionales: apertura ? [hojaDeApertura(apertura)] : [],
  };
}

export function hojaDeCastigos(reporte: CastigosDto): HojaDeReporte {
  const { filas, totales, excluido, desde, hasta } = reporte;
  const TIPOS = { castigo: 'Castigo', recuperacion: 'Recuperación' };
  const fuera = excluido && `Q ${excluido.castigado} castigados y Q ${excluido.recuperado} recuperados`;
  return {
    columnas: COLUMNAS_DE_CASTIGOS,
    filas: filas.map((fila) => ({
      ...conClase(fila),
      tipo: TIPOS[fila.tipo],
      causa: causaEnPalabras(fila.causa),
      regimenIsr: NOMBRES_DE_REGIMEN[fila.regimenIsr] ?? fila.regimenIsr,
    })),
    notas: [
      ...notasDelReporte(`Del ${desde} al ${hasta}.`, reporte, fuera),
      `Castigado: Q ${totales.castigado}. Recuperado: Q ${totales.recuperado}.`,
    ],
  };
}
