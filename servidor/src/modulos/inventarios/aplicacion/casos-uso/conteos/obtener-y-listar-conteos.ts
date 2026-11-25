import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ActaDeConteoDto, ConteoDto, FiltrosDeConteos } from '../../dto/conteo.dto.js';
import type { DependenciasDeConteos } from './dependencias-de-conteos.js';

/** La lista de conteos de las bodegas que el usuario ve (con `conteos.ver`), sin sus líneas. */
export class ListarConteos {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  ejecutar(operador: Operador, filtros: FiltrosDeConteos): Promise<ConteoDto[]> {
    const { unidadDeTrabajo, consultasDeConteos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultasDeConteos.listar(filtros));
  }
}

/** Un conteo con todas sus líneas. */
export class ObtenerConteo {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  /** @throws RecursoNoEncontrado si no existe o el usuario no ve su bodega. */
  ejecutar(operador: Operador, conteoId: string): Promise<ConteoDto> {
    const { unidadDeTrabajo, consultasDeConteos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, () => consultasDeConteos.obtener(conteoId));
  }
}

const hora = (instante: string): string => instante.slice(0, 16).replace('T', ' ');

/** Lo que el acta dice de la bodega mientras se contó (§6.10). */
export function notaDeLaBodega(conteo: Pick<ConteoDto, 'bloqueaLaBodega' | 'congeladoEn'>): string {
  if (conteo.bloqueaLaBodega) return 'La bodega no admitió movimientos mientras se contó.';
  return `La bodega siguió en movimiento: la existencia al cierre incluye lo registrado después de congelarla (${hora(conteo.congeladoEn)} UTC).`;
}

/** El acta imprimible del conteo: sus líneas, sus participantes y cómo estuvo la bodega mientras se contó. */
export class ObtenerActaDeConteo {
  constructor(private readonly dependencias: DependenciasDeConteos) {}

  /** @throws RecursoNoEncontrado si no existe o el usuario no ve su bodega. */
  ejecutar(operador: Operador, conteoId: string): Promise<ActaDeConteoDto> {
    const { unidadDeTrabajo, consultasDeConteos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conteo = await consultasDeConteos.obtener(conteoId);
      return { ...conteo, notaDeLaBodega: notaDeLaBodega(conteo) };
    });
  }
}
