import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ConteoDto, FiltrosDeConteos, LineaDeConteoDto, ResumenDeConteo } from '../dto/conteo.dto.js';

/** Si la bodega no admite movimientos mientras se cuenta: `inventarios.conteos.bloquear_bodega` (§10.4, INV-A8). */
export interface LectorDePoliticaDeConteos {
  bloquearLaBodega(operador: Operador): Promise<boolean>;
}

/** Lecturas para pantallas, siempre unidas a su conteo (la seguridad por bodega las protege). */
export interface ConsultasDeConteos {
  /** Sin las líneas (solo su resumen), de las bodegas que el usuario ve. */
  listar(filtros: FiltrosDeConteos): Promise<ConteoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el usuario no ve su bodega. */
  obtener(id: string): Promise<ConteoDto>;
  /** Una línea ya guardada, para devolverla a quien cuenta. */
  linea(conteoId: string, referencia: { articuloId: string; loteId: string | null }): Promise<LineaDeConteoDto>;
  resumen(conteoId: string): Promise<ResumenDeConteo>;
}
