/** Lo que arman las vistas puras de los reportes y dibuja la tabla genérica. */

export interface ColumnaDeVista {
  clave: string;
  titulo: string;
  /** Las cifras van a la derecha. */
  derecha?: boolean;
}

export interface FilaDeVista {
  id: string;
  celdas: Record<string, string>;
  /** Un total: se ve en negrita. */
  enfasis?: boolean;
}

export interface TablaDeVista {
  /** Para quien usa lector de pantalla (`caption`). */
  descripcion: string;
  columnas: ColumnaDeVista[];
  filas: FilaDeVista[];
}

export interface CifraDeVista {
  etiqueta: string;
  valor: string;
}

export interface VistaDeReporte {
  tabla: TablaDeVista;
  cifras: CifraDeVista[];
  /** Una segunda tabla de totales (p. ej. por moneda), si el reporte la trae. */
  totales: TablaDeVista | null;
}

/** El formato de la empresa; se inyecta para que las vistas no dependan de la sesión y se puedan probar. */
export interface Formatos {
  fecha(valor: string | null): string;
  monto(valor: string | null, moneda?: string): string;
  /** Una cantidad con separador de miles y, si se da, ese número de decimales. */
  cantidad(valor: string | null, decimales?: number): string;
  texto(valor: string | number | null | undefined): string;
}
