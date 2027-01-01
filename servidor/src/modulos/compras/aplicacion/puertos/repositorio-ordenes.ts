import type { LineaDeOrden } from '../../dominio/linea-de-orden.js';
import type { ReferenciasDeRecepciones } from '../../dominio/lo-recibido.js';
import type { Orden } from '../../dominio/orden.js';
import type { OrdenDto } from '../dto/orden.dto.js';

export interface CierreDeLineas {
  ordenId: string;
  motivo: string;
  /** Cuánto queda cerrado de cada línea. */
  lineas: { lineaId: string; cantidadCerrada: string }[];
}

export interface RepositorioOrdenes {
  /** La orden con candado hasta el final de la transacción, o `null` si no existe o no es visible. */
  bloquear(id: string): Promise<Orden | null>;
  agregar(orden: Orden): Promise<void>;
  guardar(orden: Orden): Promise<void>;
  eliminar(id: string): Promise<void>;
  /** Cambia todas las líneas; solo en borrador o mientras la versión vigente no tenga su copia. */
  reemplazarLineas(ordenId: string, lineas: readonly LineaDeOrden[]): Promise<void>;
  referenciasDeRecepciones(ordenId: string): Promise<ReferenciasDeRecepciones>;
  /** Marca como no esperado lo pendiente de las líneas dadas. */
  cerrarLineas(cierre: CierreDeLineas): Promise<void>;
  /** Guarda la copia de la versión actual; desde aquí sus líneas ya no cambian. */
  fotografiar(orden: OrdenDto): Promise<void>;
}
