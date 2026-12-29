import type { EstadoDeCuenta } from '../../servicios/tipos-de-reportes-de-cartera';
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
import { lineaDelPeriodo } from './linea-del-periodo';

const CONCEPTOS = {
  documento: 'Documento',
  nota: 'Nota',
  sustitucion: 'Sustituido por factura',
  cobro: 'Cobro',
  compensacion: 'Compensación',
  apertura: 'Cuenta de apertura (sin dinero)',
  rechazo: 'Cheque rechazado',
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
    // La baja de un cheque rechazado no es una anulación: se llama por su nombre.
    concepto: `${linea.esAnulacion && linea.concepto !== 'rechazo' ? 'Anulación de: ' : ''}${CONCEPTOS[linea.concepto]}`,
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
