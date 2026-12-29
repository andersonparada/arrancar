import type { FiguraLeida } from '../../dominio/dibujo/figura-leida.js';

/** Los terrenos de un archivo, para elegir uno antes de guardarlo. */
export interface KmlLeidoDto {
  /** Tal como lo mandó el navegador: quien sube el archivo es quien lo indica. */
  nombreDeArchivo: string;
  huellaDeArchivo: string;
  figuras: FiguraLeida[];
}
