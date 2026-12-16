import type {
  ControlParaBalance,
  NombresDeFincas,
  EntregaParaBalance,
  OrdenoParaBalance,
} from '../../dominio/balance-de-leche.js';
import type {
  ControlLecheroDto,
  FiltroDeBalanceDeLeche,
  FiltroDeControles,
  FiltroDeOrdenos,
  OrdenoDto,
} from '../dto/leche.dto.js';

/** Lo que lee el balance de leche en un rango, ya filtrado por finca, especie y comprador. */
export interface DatosParaElBalanceDeLeche {
  ordenos: OrdenoParaBalance[];
  entregas: EntregaParaBalance[];
  controles: ControlParaBalance[];
  /** Los nombres de las fincas que aparecen en el balance. */
  fincas: NombresDeFincas;
}

/** Lecturas de leche para pantallas: devuelven datos planos, sin reconstruir entidades. */
export interface ConsultasDeLeche {
  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  obtenerOrdeno(ordenoId: string): Promise<OrdenoDto>;
  /** Del más reciente al más antiguo, con sus entregas. */
  listarOrdenos(filtro: FiltroDeOrdenos): Promise<OrdenoDto[]>;
  /** @throws RecursoNoEncontrado si no existe o es de una finca que el operador no ve. */
  obtenerControl(controlId: string): Promise<ControlLecheroDto>;
  /** Del más reciente al más antiguo. */
  listarControles(filtro: FiltroDeControles): Promise<ControlLecheroDto[]>;
  /** Todos los controles de una jornada, sin tope de filas (para llevarlos con la jornada al eliminarla). */
  controlesDeLaJornada(jornadaId: string): Promise<ControlLecheroDto[]>;
  /** Los ordeños, las entregas y los controles del rango, de las fincas que el operador ve. */
  paraElBalance(filtro: FiltroDeBalanceDeLeche): Promise<DatosParaElBalanceDeLeche>;
}
