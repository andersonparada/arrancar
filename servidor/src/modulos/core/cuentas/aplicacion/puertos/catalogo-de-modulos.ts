import type { EstadoDeModuloDto } from '../dto/cuenta.dto.js';

/** Los módulos instalados y las reglas para contratarlos. */
export interface CatalogoDeModulos {
  /** Los contratados más los esenciales y sus dependencias. */
  activos(contratados: string[]): ReadonlySet<string>;
  esEsencial(modulo: string): boolean;
  /** @throws ModuloDesconocido o FaltanDependenciasDelModulo. */
  exigirQueSePuedaActivar(modulo: string, activos: ReadonlySet<string>): void;
  /** @throws ModuloEsencial o ModuloEnUso. */
  exigirQueSePuedaDesactivar(modulo: string, activos: ReadonlySet<string>): void;
  /** @throws ModuloEnUso si alguna empresa de la cuenta todavía necesita el módulo por sus datos. */
  exigirQueNingunoLoNecesite(modulo: string, activos: ReadonlySet<string>, cuentaId: string): Promise<void>;
  /** Lo que conviene saber, por los datos de la cuenta, antes de apagar el módulo. */
  avisosDeDatosAlDesactivar(modulo: string, cuentaId: string): Promise<string[]>;
  estados(activos: ReadonlySet<string>): EstadoDeModuloDto[];
}
