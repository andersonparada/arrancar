import type { AvisoDeCostos } from '../../servicios/labores.api';

/** Lo mínimo del almacenamiento del navegador que hace falta. */
export type Almacen = Pick<Storage, 'getItem' | 'setItem'>;

const LLAVE = 'arrancar.cultivos.avisos-ocultos';

/** La marca de un aviso que se puede ocultar; nulo si no se puede. */
export function marcaDe(aviso: AvisoDeCostos, usuarioId: string, cicloId: string): string | null {
  return aviso.codigo === 'contrato_en_una_division' && aviso.contratoId
    ? `${usuarioId}:${cicloId}:${aviso.contratoId}`
    : null;
}

/** Las marcas ya ocultas; si el navegador no deja leerlas, ninguna. */
export function marcasOcultas(almacen: Almacen): string[] {
  try {
    const guardadas: unknown = JSON.parse(almacen.getItem(LLAVE) ?? '[]');
    return Array.isArray(guardadas) ? guardadas.filter((marca) => typeof marca === 'string') : [];
  } catch {
    return [];
  }
}

/** Guarda las marcas; si el navegador no deja, el aviso queda oculto solo mientras la pantalla esté abierta. */
export function guardarMarcas(almacen: Almacen, marcas: string[]): void {
  try {
    almacen.setItem(LLAVE, JSON.stringify(marcas));
  } catch {
    // Sin almacenamiento (modo privado) no hay nada que corregir.
  }
}
