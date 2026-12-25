import type { ReporteDeDirectosConDineroDto } from '../aplicacion/casos-uso/cobros/reporte-de-cobros-directos.js';
import { columnas, dinero, fecha, siNo, texto } from './columnas-de-efectivo.js';

export const COLUMNAS_POR_REVISAR = [
  ...fecha(['fecha', 'Fecha'], ['anotadoEl', 'Anotado el']),
  ...dinero(['total', 'Total'], ['depositado', 'Depositado']),
  ...dinero(['exceso', 'De más sobre lo guardado'], ['sobreElTope', 'Anotado tarde']),
  ...texto(['motivoDeExceso', 'Motivo'], ['motivoDeCorreccion', 'Corrección'], ['registradoPor', 'Registró']),
  ...fecha(['fechaAnterior', 'Fecha anterior']),
  ...dinero(['totalAnterior', 'Total anterior'], ['depositadoAnterior', 'Depositado anterior']),
  ...siNo(['anulado', 'Anulado']),
];

const DEVUELTO_CON: Record<string, string> = {
  efectivo: 'Efectivo',
  mismo_cheque: 'Su mismo cheque',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  cheque_de_la_empresa: 'Cheque de la empresa',
  otro: 'Otro',
  no_se_cobro: 'No se cobró',
};

const PAPELES = { vendio: 'Vendió', autorizo: 'Autorizó', autoaprobo: 'Autoaprobó' };

const TIPOS_TARDIOS = {
  recibo: 'Recibo',
  recibo_anulado: 'Recibo anulado o rechazado',
  venta: 'Venta de contado',
  devolucion: 'Devolución',
  deposito: 'Depósito',
  deposito_anulado: 'Depósito anulado',
  salida: 'Salida de dinero',
  salida_anulada: 'Salida anulada',
  faltante: 'Faltante de un conteo',
  faltante_anulado: 'Faltante anulado',
  sobrante: 'Sobrante de un conteo',
  sobrante_anulado: 'Sobrante anulado',
  saldo_inicial: 'Saldo inicial',
  saldo_inicial_anulado: 'Saldo inicial anulado',
  dinero_del_dueno: 'Dinero del dueño',
  dinero_del_dueno_anulado: 'Dinero del dueño anulado',
};

const COLUMNAS_DE_ANULADAS = [
  ...fecha(['fechaDeAnulacion', 'Anulada'], ['fechaDeVenta', 'Fecha de la venta']),
  ...texto(['numero', 'Venta'], ['cliente', 'Cliente'], ['medio', 'Medio'], ['devueltoCon', 'Se regresó con']),
  ...texto(['vendio', 'Vendió'], ['anulo', 'Anuló'], ['autorizo', 'Autorizó']),
  ...siNo(['autoaprobada', 'Autoaprobada']),
  ...dinero(['monto', 'Monto']),
];

const COLUMNAS_DE_NO_COBRADO = [
  ...texto(['persona', 'Persona'], ['papel', 'Como']),
  ...columnas('entero', ['cantidad', 'Ventas']),
  ...dinero(['total', 'Total']),
];

const COLUMNAS_DE_TARDIOS = [
  ...fecha(['fecha', 'Fecha'], ['registradoEl', 'Anotado el']),
  ...texto(['tipo', 'Qué'], ['documento', 'Documento'], ['persona', 'Anotó']),
  ...dinero(['monto', 'Monto']),
];

const COLUMNAS_DE_FALTANTES = [
  ...texto(['persona', 'Persona']),
  ...columnas('entero', ['cantidad', 'Depósitos']),
  ...dinero(['total', 'Faltante']),
];

/** Lo que el dueño revisa aparte: anuladas, «No se cobró», faltantes por persona y lo anotado después del corte. */
export function hojasDeLaRevision({ revision }: ReporteDeDirectosConDineroDto) {
  const hoja = (nombre: string, deColumnas: typeof COLUMNAS_DE_ANULADAS, filas: object[]) => ({
    nombre,
    columnas: deColumnas,
    filas: filas.map((fila) => ({ ...fila })),
  });
  return [
    hoja(
      'Contado anulado',
      COLUMNAS_DE_ANULADAS,
      revision.ventasAnuladas.map((v) => ({ ...v, devueltoCon: DEVUELTO_CON[v.devueltoCon] })),
    ),
    hoja(
      'No se cobró',
      COLUMNAS_DE_NO_COBRADO,
      revision.noSeCobro.map((n) => ({ ...n, papel: PAPELES[n.papel] })),
    ),
    hoja('Faltantes por persona', COLUMNAS_DE_FALTANTES, revision.faltantesPorPersona),
    hoja(
      'Anotado después del corte',
      COLUMNAS_DE_TARDIOS,
      revision.registradoDespuesDelCorte.map((r) => ({ ...r, tipo: TIPOS_TARDIOS[r.tipo] })),
    ),
  ];
}

/** «Salió = depositado + faltante − sobrante», para las notas. */
export function notaDeLaSalida({ revision }: ReporteDeDirectosConDineroDto): string {
  const { salio, depositado, faltante, sobrante } = revision.salidaAlDepositar;
  return `Al depositar salió Q ${salio}: depositado Q ${depositado}, faltante Q ${faltante}, sobrante Q ${sobrante}`;
}
