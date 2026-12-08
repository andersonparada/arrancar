import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type { NumeracionDto } from '../aplicacion/dto/numeracion.dto.js';

/** Las columnas del Excel de las numeraciones de control: solo se exportan, no se importan (NC-P6). */
export const columnasDeNumeraciones: Columna[] = [
  { clave: 'nombre', titulo: 'Nombre', requerido: true, tipo: 'texto' },
  { clave: 'documento', titulo: 'Documento', requerido: true, tipo: 'texto' },
  { clave: 'forma', titulo: 'Forma de venta', requerido: false, tipo: 'texto' },
  { clave: 'caja', titulo: 'Caja', requerido: false, tipo: 'texto' },
  { clave: 'prefijo', titulo: 'Prefijo', requerido: true, tipo: 'texto' },
  { clave: 'proximoNumero', titulo: 'Próximo número', requerido: false, tipo: 'entero' },
  { clave: 'activa', titulo: 'Activa', requerido: true, tipo: 'siNo' },
];

export type FilaExportadaDeNumeracion = Record<
  (typeof columnasDeNumeraciones)[number]['clave'],
  string | number | boolean | null
>;

const DOCUMENTOS = { venta: 'Venta de control', recibo_de_pago: 'Recibo de pago', recibo_de_cobro: 'Recibo de cobro' };

/** Una numeración como fila del Excel; el próximo número sale vacío si quien exporta no tiene acceso a esa caja. */
export const aFilaExportadaDeNumeracion = (numeracion: NumeracionDto): FilaExportadaDeNumeracion => ({
  nombre: numeracion.nombre,
  documento: DOCUMENTOS[numeracion.documento],
  forma: numeracion.formaNombre,
  caja: numeracion.cajaNombre,
  prefijo: numeracion.prefijo,
  proximoNumero: numeracion.proximoNumero,
  activa: numeracion.activa,
});
