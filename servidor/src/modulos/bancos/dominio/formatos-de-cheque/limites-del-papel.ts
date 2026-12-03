import { CampoFueraDelPapel } from '../errores-de-formatos-de-cheque.js';
import type { CampoDeCheque, FormatoDeCheque } from './tipos.js';

/** Un punto tipográfico en milímetros, y el interlineado que se supone para la altura del renglón. */
const MM_POR_PUNTO = 0.3528;
const INTERLINEADO = 1.2;
const TOLERANCIA_MM = 0.001;

function camposDelFormato(formato: FormatoDeCheque): [string, CampoDeCheque][] {
  const { fecha } = formato;
  const deLaFecha: [string, CampoDeCheque | null][] =
    fecha.modo === 'texto'
      ? [['fecha.lugarYFecha', fecha.lugarYFecha]]
      : [
          ['fecha.lugar', fecha.lugar],
          ['fecha.dia', fecha.dia],
          ['fecha.mes', fecha.mes],
          ['fecha.anio', fecha.anio],
        ];
  const demas: [string, CampoDeCheque | null][] = [
    ['beneficiario', formato.beneficiario],
    ['montoEnNumeros', formato.montoEnNumeros],
    ['montoEnLetras', formato.montoEnLetras],
    ['noNegociable', formato.noNegociable],
    ['paraAbonoEnCuenta', formato.paraAbonoEnCuenta],
    ['talonFecha', formato.talonFecha],
    ['talonBeneficiario', formato.talonBeneficiario],
    ['talonMonto', formato.talonMonto],
    ['talonConcepto', formato.talonConcepto],
  ];
  const todos = [...deLaFecha, ...demas, ...segundaLineaDelMonto(formato)];
  return todos.filter((par): par is [string, CampoDeCheque] => par[1] !== null);
}

/** La segunda línea del monto en letras es una caja propia: solo cuenta si las letras son visibles. */
function segundaLineaDelMonto(formato: FormatoDeCheque): [string, CampoDeCheque | null][] {
  const { montoEnLetras } = formato;
  const segunda = montoEnLetras.segundaLinea;
  if (!montoEnLetras.visible || segunda === null) return [];
  return [['montoEnLetras.segundaLinea', { ...montoEnLetras, ...segunda }]];
}

function cabe(formato: FormatoDeCheque, campo: CampoDeCheque): boolean {
  const { papel, desplazamiento, letra } = formato;
  const x = campo.xMm + desplazamiento.xMm;
  const y = campo.yMm + desplazamiento.yMm;
  const alto = (campo.tamanoPt ?? letra.tamanoPt) * MM_POR_PUNTO * INTERLINEADO;
  return (
    x >= -TOLERANCIA_MM &&
    y >= -TOLERANCIA_MM &&
    x + campo.anchoMm <= papel.anchoMm + TOLERANCIA_MM &&
    y + alto <= papel.altoMm + TOLERANCIA_MM
  );
}

/** Los campos visibles que, con el desplazamiento, se salen del papel (alto = `tamanoPt × 0.3528 × 1.2` mm). */
export function camposFueraDelPapel(formato: FormatoDeCheque): string[] {
  return camposDelFormato(formato)
    .filter(([, campo]) => campo.visible && !cabe(formato, campo))
    .map(([nombre]) => nombre);
}

/**
 * Regla de guardado: ningún campo visible fuera del papel. Se llama solo al guardar una capa, nunca al leer: un
 * formato viejo que se sale del papel se sigue leyendo.
 * @throws CampoFueraDelPapel con la lista de campos.
 */
export function exigirQueCabeEnElPapel(formato: FormatoDeCheque): FormatoDeCheque {
  const fuera = camposFueraDelPapel(formato);
  if (fuera.length > 0) throw new CampoFueraDelPapel(fuera);
  return formato;
}
