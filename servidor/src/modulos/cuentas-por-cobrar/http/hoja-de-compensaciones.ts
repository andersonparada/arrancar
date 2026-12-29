import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type { ReporteDeCompensacionesDto } from '../aplicacion/casos-uso/compensaciones/reporte-de-compensaciones.js';
import type { CompensacionDto } from '../aplicacion/dto/compensacion.dto.js';
import { dinero, fecha, texto } from './columnas-de-cartera.js';
import type { HojaDeReporte } from './excel-de-reporte-de-cartera.js';

const NOMBRES_DE_RESPALDO = {
  liquidacion_firmada: 'Liquidación firmada',
  escritura_publica: 'Escritura pública',
  contrato_de_cuenta_corriente: 'Contrato de cuenta corriente',
};

const siNo = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'siNo' });

const COLUMNAS: Columna[] = [
  texto('numero', 'Número'),
  fecha('fecha', 'Fecha'),
  texto('nombre', 'Cliente y proveedor'),
  texto('referencia', 'Referencia del acuerdo'),
  texto('respaldo', 'Respaldo'),
  dinero('monto', 'Monto'),
  siNo('aviso', 'Con aviso del umbral'),
  texto('estado', 'Estado'),
  fecha('anuladaEl', 'Anulada el'),
];

const fila = (c: CompensacionDto) => ({
  numero: c.numero,
  fecha: c.fecha,
  nombre: c.nombre,
  referencia: c.referenciaDelAcuerdo,
  respaldo: NOMBRES_DE_RESPALDO[c.tipoDeRespaldo],
  monto: c.monto,
  aviso: c.avisoDelUmbral !== null,
  estado: c.estado === 'vigente' ? 'Vigente' : 'Anulada',
  anuladaEl: c.anulacion?.fecha ?? null,
});

/** «Compensaciones por período» en Excel: las filas, y el período y el total en las notas. */
export function hojaDeCompensaciones(reporte: ReporteDeCompensacionesDto): HojaDeReporte {
  const { desde, hasta, filas, total, notas } = reporte;
  return {
    columnas: COLUMNAS,
    filas: filas.map(fila),
    notas: [`Del ${desde} al ${hasta}. Total vigente: Q${total}.`, ...notas],
  };
}
