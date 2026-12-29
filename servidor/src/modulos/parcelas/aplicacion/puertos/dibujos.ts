import type { Dibujo, DibujoId } from '../../dominio/dibujo/dibujo.js';
import type { DibujoDto } from '../dto/dibujo.dto.js';
import type { UsoDeParcela } from '../../dominio/uso.js';

/** El dibujo elegido de una parcela, con el uso que tiene hoy. */
export interface DibujoDelPlano {
  dibujo: DibujoDto;
  usoVigente: UsoDeParcela | null;
}

export interface RepositorioDibujos {
  /** Los dibujos en el plano de una localidad. */
  delPlano(localidadId: string): Promise<DibujoDelPlano[]>;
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
