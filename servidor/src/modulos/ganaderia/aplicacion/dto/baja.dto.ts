import type { SoporteDeBaja } from '../../dominio/soporte-de-baja.js';
import type { CausaDeBaja, ClaseDeDocumento, EstadoDeRegistro, TipoDeBaja } from '../../dominio/tipos-de-salida.js';
import type { AvisoDeSalida } from './compra.dto.js';
import type { DocumentoDeRespaldoDto } from './documento-de-respaldo.dto.js';
import type { VentaResumidaDto } from './venta.dto.js';

/** Una baja tal como la ve la lista. `soporte` sale de los documentos de respaldo que tiene. */
export interface BajaDto {
  id: string;
  animalId: string | null;
  animalArete: string | null;
  loteId: string | null;
  cabezas: number;
  categoria: string | null;
  fecha: string;
  tipo: TipoDeBaja;
  ventaId: string | null;
  ventaNumero: number | null;
  causa: CausaDeBaja | null;
  detalleDeCausa: string | null;
  pesoKg: string | null;
  retiroForzado: boolean;
  estado: EstadoDeRegistro;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  observaciones: string | null;
  soporte: SoporteDeBaja;
}

/** Lo que trae la consulta de una baja antes de calcular su soporte. */
export interface BajaLeida extends Omit<BajaDto, 'soporte'> {
  clasesDeDocumento: ClaseDeDocumento[];
}

export interface FichaDeBajaDto extends BajaDto {
  documentos: DocumentoDeRespaldoDto[];
  /** La venta de la que salió, si es una baja por venta; sin `ganaderia.ventas.ver`, sin precios. */
  venta: VentaResumidaDto | null;
}

/** Lo que se recibe para dar de baja un animal que no se vende (la venta tiene su propia solicitud). */
export interface SolicitudDeBaja {
  animalId: string;
  fecha: string;
  tipo: Exclude<TipoDeBaja, 'venta'>;
  causa: CausaDeBaja | null;
  detalleDeCausa: string | null;
  pesoKg: string | null;
  observaciones: string | null;
  forzarRetiro: { motivo: string } | null;
}

/** La baja de cabezas de un lote por cabezas. */
export type SolicitudDeBajaDeLote = Omit<SolicitudDeBaja, 'animalId'> & {
  loteId: string;
  categoria: string;
  cabezas: number;
  claveDeCaptura: string;
  /** Solo lo pone el conteo (la ruta no lo admite): el faltante que se anota. */
  conteoId?: string;
};

/** Lo que responde dar de baja: la baja y lo que conviene avisar. */
export interface ResultadoDeBaja {
  baja: FichaDeBajaDto;
  avisos: AvisoDeSalida[];
}

export interface FiltroDeBajas {
  localidadId?: string;
  animalId?: string;
  /** Máximo de filas; sin él, 500 (los reportes piden más). */
  limite?: number;
  tipo?: TipoDeBaja;
  estado?: EstadoDeRegistro;
  desde?: string;
  hasta?: string;
  /** Solo las vigentes que piden soporte y no lo tienen suficiente. */
  sinSoporte?: boolean;
}
