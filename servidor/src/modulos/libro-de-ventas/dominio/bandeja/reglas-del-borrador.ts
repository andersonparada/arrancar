import { esNota, FAMILIA_DEL_TIPO_DTE, type TipoDeDocumento } from '../tipos-de-documento.js';
import { elTipoDeDteNoLlevaIva } from '../regimen-de-la-empresa.js';
import type { BorradorDelDte, DatosDelDte, DteEmitido } from './dte-emitido.js';
import {
  BorradorDeDteInvalido,
  DteAnuladoEnLaSat,
  DteNoEstaPendiente,
  FacturaSoloEnNotas,
  MontosEnColumnasDesconocidas,
} from './errores-de-bandeja.js';
import { columnasDesconocidasConMonto } from './montos-en-columnas-desconocidas.js';

/** Los cambios al borrador de una fila: lo que no viene no se toca y `null` lo deja sin completar. */
export type CambiosAlBorrador = Partial<BorradorDelDte>;

/** Quita las claves sin valor (`undefined`) para que no borren lo ya completado. */
export function cambiosDefinidos(cambios: CambiosAlBorrador): CambiosAlBorrador {
  return Object.fromEntries(Object.entries(cambios).filter(([, valor]) => valor !== undefined));
}

/**
 * Revisa los cambios contra el DTE: solo una nota lleva factura afectada y el tipo de línea que se pone debe ser
 * coherente con la clase fiscal (`gravada` sin IVA solo en las familias que nunca lo llevan).
 * @throws FacturaSoloEnNotas o BorradorDeDteInvalido.
 */
export function exigirBorradorValido(
  dte: Pick<DatosDelDte, 'tipoDte' | 'iva'>,
  cambios: CambiosAlBorrador,
  tipoDeLaFactura: TipoDeDocumento | null = null,
): void {
  const { documentoAfectadoId, claseFiscal } = cambios;
  if (documentoAfectadoId && !esNota(FAMILIA_DEL_TIPO_DTE[dte.tipoDte])) throw new FacturaSoloEnNotas();
  if (claseFiscal === 'gravada' && Number(dte.iva) === 0 && !elTipoDeDteNoLlevaIva(dte.tipoDte, tipoDeLaFactura)) {
    throw new BorradorDeDteInvalido('Una línea gravada necesita IVA: el DTE no lo trae. Escoja exenta u otra clase.');
  }
}

/** Un DTE que la SAT marca anulado no se registra. @throws DteAnuladoEnLaSat */
export function exigirVigenteEnLaSat(dte: DteEmitido): void {
  if (dte.instantanea().estadoSat === 'anulado') throw new DteAnuladoEnLaSat();
}

/**
 * Lo que se exige de la fila misma para registrarla: pendiente, vigente en la SAT y sin montos en columnas que el mapa
 * no conoce (esos se registran en el formulario, donde se ven).
 * @throws DteNoEstaPendiente, DteAnuladoEnLaSat o MontosEnColumnasDesconocidas.
 */
export function exigirRegistrable(dte: DteEmitido, encabezadosNoReconocidos: readonly string[]): void {
  const datos = dte.instantanea();
  if (datos.estado !== 'pendiente') throw new DteNoEstaPendiente(datos.estado);
  exigirVigenteEnLaSat(dte);
  const columnas = columnasDesconocidasConMonto(datos.filaOriginal, encabezadosNoReconocidos);
  if (columnas.length > 0) throw new MontosEnColumnasDesconocidas(columnas);
}
