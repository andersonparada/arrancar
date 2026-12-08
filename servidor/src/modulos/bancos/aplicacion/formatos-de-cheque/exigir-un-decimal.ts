import { FormatoDeChequeInvalido } from '../../dominio/errores-de-impresion.js';
import { entradasSeguras, esObjeto } from './fundir-sin-prototipos.js';

const TOLERANCIA = 1e-9;

function tieneUnDecimal(valor: number): boolean {
  const decimas = valor * 10;
  return Math.abs(decimas - Math.round(decimas)) < TOLERANCIA;
}

function medidasConMasDecimales(valor: unknown, ruta: string): string[] {
  if (typeof valor === 'number') return tieneUnDecimal(valor) ? [] : [ruta];
  if (!esObjeto(valor)) return [];
  return entradasSeguras(valor).flatMap(([llave, contenido]) =>
    medidasConMasDecimales(contenido, ruta ? `${ruta}.${llave}` : llave),
  );
}

/**
 * Las medidas de los ajustes se escriben con un decimal (0.1 mm, P-13.5). Se exige solo al guardar: al leer, un formato
 * guardado con más decimales se sigue imprimiendo.
 * @throws FormatoDeChequeInvalido si alguna medida tiene más de un decimal.
 */
export function exigirUnDecimal(ajustes: unknown): void {
  const campos = medidasConMasDecimales(ajustes, '');
  if (campos.length === 0) return;
  throw new FormatoDeChequeInvalido('Las medidas se escriben con un decimal (0.1 mm).', {
    campos: campos.map((campo) => `${campo}: debe tener un solo decimal`),
  });
}
