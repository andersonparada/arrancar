import type { Dibujo, DibujoId, MetodoDeDibujo } from '../../dominio/dibujo/dibujo.js';
import type { MultiPoligono } from '../../dominio/dibujo/geometria.js';
import type { DibujoDto, DibujoResumenDto } from '../dto/dibujo.dto.js';
import type { UsoDeParcela } from '../../dominio/uso.js';

/** Lo que el plano necesita del dibujo elegido de una parcela; nunca la geometría completa ni las esquinas. */
export interface DibujoDelPlano {
  parcelaId: string;
  metodo: MetodoDeDibujo;
  areaCalculadaM2: string;
  margenM2: string | null;
  precisionTipicaM: string | null;
  /** La forma guardada para el plano, ya simplificada. */
  geometria: MultiPoligono;
  usoVigente: UsoDeParcela | null;
}

export interface RepositorioDibujos {
  /** Los dibujos en el plano de las parcelas activas de una localidad. */
  delPlano(localidadId: string): Promise<DibujoDelPlano[]>;
  buscarBloqueando(id: DibujoId): Promise<Dibujo | null>;
  buscarPorClave(clave: string): Promise<Dibujo | null>;
  agregar(dibujo: Dibujo): Promise<void>;
  guardar(dibujo: Dibujo): Promise<void>;
  /** Deja a la parcela sin dibujo en el plano. */
  quitarDelPlano(parcelaId: string): Promise<void>;
  /** Todos, también los anulados; el más reciente primero. */
  listar(parcelaId: string): Promise<DibujoResumenDto[]>;
  /** Cuántos tiene la parcela, contando los anulados. */
  contar(parcelaId: string): Promise<number>;
  hayEnElPlano(parcelaId: string): Promise<boolean>;
  obtener(dibujoId: string): Promise<DibujoDto>;
  /** Borra los de una parcela que se elimina y los devuelve para la auditoría. */
  eliminarDe(parcelaId: string): Promise<DibujoDto[]>;
}
