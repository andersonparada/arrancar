import type { Dibujo, DibujoId } from '../../dominio/dibujo/dibujo.js';
import type { DibujoDto } from '../dto/dibujo.dto.js';

export interface RepositorioDibujos {
  buscarBloqueando(id: DibujoId): Promise<Dibujo | null>;
  buscarPorClave(clave: string): Promise<Dibujo | null>;
  agregar(dibujo: Dibujo): Promise<void>;
  guardar(dibujo: Dibujo): Promise<void>;
  /** Deja a la parcela sin dibujo en el plano. */
  quitarDelPlano(parcelaId: string): Promise<void>;
  /** Todos, también los anulados; el más reciente primero. */
  listar(parcelaId: string): Promise<DibujoDto[]>;
  obtener(dibujoId: string): Promise<DibujoDto>;
  /** Borra los de una parcela que se elimina y los devuelve para la auditoría. */
  eliminarDe(parcelaId: string): Promise<DibujoDto[]>;
}
