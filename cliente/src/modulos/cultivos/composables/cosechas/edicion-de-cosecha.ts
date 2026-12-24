import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDeCosecha, DatosDeProductoCosechado } from '../../servicios/cosechas.api';
import { numeroDeCantidad } from '../aplicaciones/calculos-de-aplicacion';
import { porcentajeEscrito, toneladasDeVolumen, type MedicionEscrita } from './medicion-de-cosecha';

/** Un producto mientras se escribe: qué es, su calidad y su medición. */
export interface RenglonEnEdicion extends MedicionEscrita {
  clave: number;
  articuloId: string | null;
  calidad: string;
  humedadPct: string;
  boletaDeBascula: string;
}

/** Lo que muestra el formulario de registrar una cosecha. */
export interface EdicionDeCosecha {
  cicloId: string | null;
  /** La parcela elegida; nula es «No sé / varias parcelas». */
  parcelaId: string | null;
  fecha: string;
  bodegaId: string | null;
  observaciones: string;
  renglones: RenglonEnEdicion[];
}

/** Un producto nuevo, sin elegir, medido por báscula. */
export const renglonNuevo = (clave: number): RenglonEnEdicion => ({
  clave,
  articuloId: null,
  calidad: '',
  metodoDeMedicion: 'bascula',
  cantidad: '',
  volumenM3: '',
  densidadTM3: '',
  mermaNormalPct: '',
  humedadPct: '',
  boletaDeBascula: '',
});

/** Una cosecha nueva en la fecha dada y, si ya se sabe, en el ciclo y la bodega dados. */
export const cosechaNueva = (
  fecha: string,
  inicial: { cicloId?: string | null; bodegaId?: string | null } = {},
): EdicionDeCosecha => ({
  cicloId: inicial.cicloId ?? null,
  parcelaId: null,
  fecha,
  bodegaId: inicial.bodegaId ?? null,
  observaciones: '',
  renglones: [renglonNuevo(1)],
});

/** «Otra calidad» del mismo producto: conserva el producto, el método y la merma; lo medido y la calidad empiezan vacíos. */
export const otraCalidad = (anterior: RenglonEnEdicion, clave: number): RenglonEnEdicion => ({
  ...renglonNuevo(clave),
  articuloId: anterior.articuloId,
  metodoDeMedicion: anterior.metodoDeMedicion,
  mermaNormalPct: anterior.mermaNormalPct,
});

/** «Otra igual»: conserva ciclo, fecha y bodega; los productos vuelven a empezar. */
export const otraIgual = (anterior: EdicionDeCosecha): EdicionDeCosecha => cosechaNueva(anterior.fecha, anterior);

const comoDecimal = (texto: string): string | null => textoONulo(sinMiles(texto));

/** Lo que se manda de un producto: por volumen no va la cantidad (se calcula) y en los demás no van volumen ni densidad. */
export function datosDeProducto(renglon: RenglonEnEdicion): DatosDeProductoCosechado {
  const porVolumen = renglon.metodoDeMedicion === 'volumen';
  return {
    articuloId: renglon.articuloId ?? '',
    cantidad: porVolumen ? null : comoDecimal(renglon.cantidad),
    calidad: textoONulo(renglon.calidad),
    metodoDeMedicion: renglon.metodoDeMedicion,
    volumenM3: porVolumen ? comoDecimal(renglon.volumenM3) : null,
    densidadTM3: porVolumen ? comoDecimal(renglon.densidadTM3) : null,
    mermaNormalPct: comoDecimal(renglon.mermaNormalPct),
    humedadPct: comoDecimal(renglon.humedadPct),
    boletaDeBascula: textoONulo(renglon.boletaDeBascula),
  };
}

/** Los productos con algo escrito: un renglón vacío no cuenta. */
export const renglonesEscritos = (edicion: EdicionDeCosecha): RenglonEnEdicion[] =>
  edicion.renglones.filter(({ articuloId, cantidad, volumenM3 }) => articuloId || cantidad.trim() || volumenM3.trim());

/** Lo que se manda al servidor. */
export const datosDeCosecha = (edicion: EdicionDeCosecha): DatosDeCosecha => ({
  cicloId: edicion.cicloId ?? '',
  parcelaId: edicion.parcelaId,
  fecha: edicion.fecha,
  bodegaId: edicion.bodegaId ?? '',
  observaciones: textoONulo(edicion.observaciones),
  renglones: renglonesEscritos(edicion).map(datosDeProducto),
});

function faltaEnLaMedicion(renglon: RenglonEnEdicion, numero: number): string | null {
  const donde = `Producto ${numero}`;
  if (renglon.metodoDeMedicion === 'volumen') {
    return toneladasDeVolumen(renglon.volumenM3, renglon.densidadTM3) === null
      ? `${donde}: escriba el volumen en m³ y la densidad en toneladas por m³, mayores que cero.`
      : null;
  }
  return numeroDeCantidad(renglon.cantidad) === null
    ? `${donde}: escriba la cantidad cosechada, mayor que cero.`
    : null;
}

function faltaEnElRenglon(renglon: RenglonEnEdicion, numero: number): string | null {
  if (!renglon.articuloId) return `Producto ${numero}: elija qué se cosechó o quite el renglón.`;
  if (porcentajeEscrito(renglon.mermaNormalPct) === null || porcentajeEscrito(renglon.humedadPct) === null)
    return `Producto ${numero}: la merma y la humedad van de 0 a 100.`;
  return faltaEnLaMedicion(renglon, numero);
}

/** Lo que falta para poder guardar, en palabras del operador; `null` si ya se puede. */
export function faltaParaGuardar(edicion: EdicionDeCosecha): string | null {
  if (!edicion.cicloId) return 'Elija el ciclo.';
  if (!edicion.bodegaId) return 'Elija la bodega en la que entra la cosecha.';
  const escritos = renglonesEscritos(edicion);
  if (!escritos.length) return 'Escriba al menos un producto cosechado.';
  for (const [indice, renglon] of escritos.entries()) {
    const falta = faltaEnElRenglon(renglon, indice + 1);
    if (falta) return falta;
  }
  return null;
}
