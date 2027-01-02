import type { HojaSimple } from '../../../../core/intercambio/aplicacion/puertos/libro-de-excel.js';
import type { CompraPagadaDto } from '../../puertos/puertos-de-pagos.js';
import type { SituacionDePago } from '../../../dominio/calculo-de-pago.js';
import type { FormaGuardada } from '../../../dominio/pago-de-documento.js';

const SITUACIONES: Record<SituacionDePago, string> = {
  le_deben: 'El proveedor le debe',
  pagada: 'Pagada',
  por_aclarar: 'Falta aclarar',
  sin_pagar: 'Sin pagar',
};

const FORMAS: Record<FormaGuardada, string> = {
  banco: 'Banco de la empresa',
  contador: 'Lo asentó el contador',
  efectivo: 'Efectivo de la empresa',
  por_aclarar: 'No se sabe todavía',
  propietario: 'El dueño o un socio',
};

const fecha = (iso: string | null): string => (iso ? iso.split('-').reverse().join('/') : '');

function fila(compra: CompraPagadaDto): unknown[] {
  return [
    fecha(compra.fechaEmision),
    compra.proveedorNombre,
    compra.serie ?? '',
    compra.numero,
    Number(compra.total),
    Number(compra.saldo),
    SITUACIONES[compra.situacion],
    compra.forma ? FORMAS[compra.forma] : '',
    fecha(compra.fechaDePago),
    compra.usuarioNombre ?? '',
    compra.sinBancarizar ? 'Sí' : '',
    compra.efectivoSinSalida ? 'Sí' : '',
  ];
}

/** La hoja de «Compras ya pagadas», con su total al final. */
export function hojaDeComprasPagadas(filas: readonly CompraPagadaDto[], total: string): HojaSimple {
  return {
    nombre: 'Compras ya pagadas',
    encabezados: [
      'Fecha de la factura',
      'Proveedor',
      'Serie',
      'Número',
      'Total (Q)',
      'Saldo (Q)',
      'Situación',
      'Con qué se pagó',
      'Día del pago',
      'Lo anotó',
      'Efectivo sin bancarizar',
      'Efectivo sin salida ligada',
    ],
    filas: [...filas.map(fila), ['', 'Total', '', '', Number(total), '', '', '', '', '', '', '']],
  };
}
