import type { DesteteDeCamada } from '../../dominio/destete-de-camada.js';
import type { DesteteDeCamadaDto } from '../dto/destete-de-camada.dto.js';

export interface DesteteGuardado {
  destete: DesteteDeCamada;
  registradoPor: string | null;
}

/** Guarda y lee los destetes de camada; nunca se borran. La RLS los limita por empresa y por la finca de la cerda. */
export interface RepositorioDestetesDeCamada {
  buscar(id: string): Promise<DesteteDeCamada | null>;
  buscarPorClave(claveDeCaptura: string): Promise<DesteteGuardado | null>;
  vigenteDelParto(partoId: string): Promise<DesteteDeCamada | null>;
  /** Todos los de la cerda, vigentes y anulados, por fecha. */
  deLaMadre(madreId: string): Promise<DesteteDeCamadaDto[]>;
  obtener(id: string): Promise<DesteteDeCamadaDto>;
  /** Falso si la clave de captura ya la usó otro destete. */
  agregar(destete: DesteteDeCamada): Promise<boolean>;
  guardarAnulacion(destete: DesteteDeCamada): Promise<void>;
}
