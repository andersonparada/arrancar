import type { DatosDeProduccionEsperada } from '../../dominio/produccion-esperada.js';
import type { ProduccionEsperadaDto } from '../dto/produccion-esperada.dto.js';

/** Guarda la producción esperada por coproducto de un ciclo. La seguridad por empresa y localidad (RLS) limita lo que se ve. */
export interface RepositorioDeProduccionesEsperadas {
  /** Deja como producciones esperadas del ciclo exactamente las recibidas. */
  reemplazar(
    ciclo: { id: string; empresaId: string; localidadId: string },
    producciones: readonly DatosDeProduccionEsperada[],
  ): Promise<void>;
}

export interface ConsultasDeProduccionesEsperadas {
  listar(cicloId: string): Promise<ProduccionEsperadaDto[]>;
}
