import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { sumarDias } from '../../../../core/calendario/dominio/fecha-iso.js';
import type { BalanceDeLeche } from '../../../dominio/balance-de-leche.js';
import { armarBalanceDeLeche } from '../../../dominio/balance-de-leche.js';
import { LecheInvalida } from '../../../dominio/errores-de-leche.js';
import type {
  ControlLecheroDto,
  FiltroDeBalanceDeLeche,
  FiltroDeControles,
  FiltroDeOrdenos,
  OrdenoDto,
} from '../../dto/leche.dto.js';
import type { DependenciasDeControles, DependenciasDeOrdenos } from './dependencias-de-leche.js';

type LecturaDeOrdenos = Pick<DependenciasDeOrdenos, 'unidadDeTrabajo' | 'consultas'>;
type LecturaDeControles = Pick<DependenciasDeControles, 'unidadDeTrabajo' | 'consultas'>;

/** El balance abarca como máximo un año: un rango mayor se pide en partes. */
const MAXIMO_DE_DIAS_DEL_BALANCE = 366;

export class ListarOrdenos {
  constructor(private readonly dependencias: LecturaDeOrdenos) {}

  /** Del más reciente al más antiguo, con sus entregas, de las fincas que el operador ve. */
  ejecutar(operador: Operador, filtro: FiltroDeOrdenos): Promise<OrdenoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listarOrdenos(filtro));
  }
}

export class ObtenerOrdeno {
  constructor(private readonly dependencias: LecturaDeOrdenos) {}

  /** @throws RecursoNoEncontrado si no existe o no se ve. */
  ejecutar(operador: Operador, ordenoId: string): Promise<OrdenoDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtenerOrdeno(ordenoId));
  }
}

export class ListarControlesLecheros {
  constructor(private readonly dependencias: LecturaDeControles) {}

  /** Del más reciente al más antiguo. */
  ejecutar(operador: Operador, filtro: FiltroDeControles): Promise<ControlLecheroDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.listarControles(filtro));
  }
}

export class ObtenerControlLechero {
  constructor(private readonly dependencias: LecturaDeControles) {}

  /** @throws RecursoNoEncontrado si no existe o no se ve. */
  ejecutar(operador: Operador, controlId: string): Promise<ControlLecheroDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultas.obtenerControl(controlId));
  }
}

export class ConsultarBalanceDeLeche {
  constructor(private readonly dependencias: LecturaDeOrdenos) {}

  /**
   * El balance de leche de un rango de hasta un año: producida contra destinos por mes, finca y especie; litros
   * entregados por comprador y período (para cuadrarlos a mano contra lo facturado) y control por hembra contra el
   * tanque. No calcula impuestos: el IVA de la leche entregada nace con la entrega o con la factura, lo que ocurra primero.
   * @throws LecheInvalida si el rango está al revés o pasa de un año.
   */
  async ejecutar(operador: Operador, filtro: FiltroDeBalanceDeLeche): Promise<BalanceDeLeche> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    if (filtro.desde > filtro.hasta) throw new LecheInvalida('La fecha inicial no puede ser posterior a la final.');
    if (filtro.hasta > sumarDias(filtro.desde, MAXIMO_DE_DIAS_DEL_BALANCE))
      throw new LecheInvalida('El balance abarca hasta un año: pida el rango en partes.');
    return unidadDeTrabajo.ejecutar(operador, async () =>
      armarBalanceDeLeche({ ...(await consultas.paraElBalance(filtro)), periodo: filtro.periodo }),
    );
  }
}
