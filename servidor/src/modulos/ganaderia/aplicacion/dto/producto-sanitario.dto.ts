import type { TipoDeProductoSanitario, UnidadDeDosis } from '../../dominio/producto-sanitario.js';

/** Producto sanitario tal como lo ve el usuario en pantalla. */
export interface ProductoSanitarioDto {
  id: string;
  nombre: string;
  tipo: TipoDeProductoSanitario;
  principioActivo: string | null;
  diasDeRetiroDeLeche: number;
  diasDeRetiroDeCarne: number;
  dosisSugerida: string | null;
  unidadDeDosis: UnidadDeDosis | null;
  articuloId: string | null;
  /** El nombre del artículo de Inventarios ligado (solo lectura; en Excel se escribe en su columna). */
  articuloNombre: string | null;
  activo: boolean;
}

/** Lo que se recibe para registrar o cambiar un producto sanitario, ya validado en su forma. */
export type SolicitudDeProductoSanitario = Omit<ProductoSanitarioDto, 'id' | 'articuloNombre'>;
