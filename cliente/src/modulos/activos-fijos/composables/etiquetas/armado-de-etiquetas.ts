import { encode } from 'uqr';
import type { Activo } from '../../servicios/activos.api';

/** Cómo se acomodan las etiquetas en el papel. Medidas en CSS (`in`, `mm`). */
export interface FormatoDeEtiquetas {
  clave: 'carta-30' | 'carta-10' | 'rollo';
  nombre: string;
  descripcion: string;
  /** Regla `@page` para imprimir: tamaño y margen de la hoja. */
  pagina: { tamano: string; margen: string };
  cuadricula: { columnas: number; ancho: string; alto: string; huecoX: string; huecoY: string };
}

export const FORMATOS_DE_ETIQUETAS: FormatoDeEtiquetas[] = [
  {
    clave: 'carta-30',
    nombre: 'Hoja carta, 30 etiquetas',
    descripcion: '3 columnas por 10 filas (2.625 × 1 pulgadas, como Avery 5160). Ideal para bienes pequeños.',
    pagina: { tamano: 'letter', margen: '0.5in 0.19in' },
    cuadricula: { columnas: 3, ancho: '2.625in', alto: '1in', huecoX: '0.125in', huecoY: '0in' },
  },
  {
    clave: 'carta-10',
    nombre: 'Hoja carta, 10 etiquetas',
    descripcion: '2 columnas por 5 filas (4 × 2 pulgadas, como Avery 5163). Etiquetas grandes, más fáciles de leer.',
    pagina: { tamano: 'letter', margen: '0.5in 0.16in' },
    cuadricula: { columnas: 2, ancho: '4in', alto: '2in', huecoX: '0.19in', huecoY: '0in' },
  },
  {
    clave: 'rollo',
    nombre: 'Rollo de etiquetas',
    descripcion: 'Una etiqueta por página de 50 × 30 mm, para impresoras térmicas de rollo.',
    pagina: { tamano: '50mm 30mm', margen: '0' },
    cuadricula: { columnas: 1, ancho: '50mm', alto: '30mm', huecoX: '0mm', huecoY: '0mm' },
  },
];

/** Los datos de una etiqueta lista para imprimir; el QR solo lleva `url`. */
export interface EtiquetaParaImprimir {
  id: string;
  codigo: string;
  descripcion: string;
  localidad: string | null;
  url: string;
}

/** El enlace a la ficha del activo que lleva el QR: solo el identificador, ningún dato del activo (diseño §12). */
export function urlDeFicha(origen: string, activoId: string): string {
  return `${origen}/activos-fijos/activos/${activoId}`;
}

/** Las etiquetas de los activos elegidos, en el orden de la lista. */
export function armarEtiquetas(
  activos: Activo[],
  elegidos: ReadonlySet<string>,
  origen: string,
): EtiquetaParaImprimir[] {
  return activos
    .filter((activo) => elegidos.has(activo.id))
    .map((activo) => ({
      id: activo.id,
      codigo: activo.codigo,
      descripcion: activo.descripcion,
      localidad: activo.localidadNombre,
      url: urlDeFicha(origen, activo.id),
    }));
}

/** Los identificadores que vienen en la dirección (`?ids=a,b`), sin vacíos ni repetidos. */
export function idsDeLaDireccion(valor: unknown): string[] {
  const texto = Array.isArray(valor) ? valor.join(',') : typeof valor === 'string' ? valor : '';
  const ids = texto
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  return [...new Set(ids)];
}

/**
 * El QR como un solo trazo SVG (un cuadrito por módulo oscuro), sin zona blanca: la deja la etiqueta.
 * Corrección de errores media (M): resiste rayones sin hacer el código denso.
 */
export function trazoDeQr(texto: string): { trazo: string; lado: number } {
  const { data, size } = encode(texto, { ecc: 'M', border: 0 });
  const partes: string[] = [];
  data.forEach((fila, y) =>
    fila.forEach((oscuro, x) => {
      if (oscuro) partes.push(`M${x} ${y}h1v1h-1z`);
    }),
  );
  return { trazo: partes.join(''), lado: size };
}

/** La regla `@page` del formato elegido. */
export function reglaDePagina(formato: FormatoDeEtiquetas): string {
  return `@page { size: ${formato.pagina.tamano}; margin: ${formato.pagina.margen}; }`;
}

/** Lo que se le quita al alto de cada etiqueta al imprimir para que el redondeo no saque una página en blanco. */
const HOLGURA_DE_IMPRESION_MM = 0.2;

/** El alto de cada etiqueta al imprimir: en rollo (una por página) lleva holgura; en hoja de etiquetas es el mismo. */
export function altoDeImpresion(formato: FormatoDeEtiquetas): string {
  if (formato.clave !== 'rollo') return formato.cuadricula.alto;
  const alto = Number.parseFloat(formato.cuadricula.alto);
  return `${Math.round((alto - HOLGURA_DE_IMPRESION_MM) * 100) / 100}mm`;
}
