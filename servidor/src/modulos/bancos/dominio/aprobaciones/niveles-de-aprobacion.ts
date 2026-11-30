/** Cuántas personas distintas deben aprobar: ninguna (no pasa por aprobación), una o dos. */
export type CantidadDeAprobadores = 0 | 1 | 2;

/** Un nivel: desde cuánto (en centavos, inclusive) piden `aprobadores` personas. */
export interface NivelDeAprobacion {
  desdeCentavos: number;
  aprobadores: 1 | 2;
}

/** Qué nivel alcanza un monto: `nivel` es su posición (1 o 2), o `null` si no llega al primero. */
export interface NivelAlcanzado {
  aprobadores: CantidadDeAprobadores;
  nivel: number | null;
}

const MAXIMO_DE_NIVELES = 2;

/**
 * Los niveles de aprobación de una empresa (`bancos.aprobaciones.niveles`): uno o dos, ordenados por monto. El primero
 * fija el umbral: lo que no lo alcanza no pide aprobación.
 */
export class NivelesDeAprobacion {
  private constructor(private readonly niveles: readonly NivelDeAprobacion[]) {}

  /** @throws Error si no hay uno o dos niveles, o si sus montos no crecen y sus aprobadores bajan. */
  static desde(niveles: readonly NivelDeAprobacion[]): NivelesDeAprobacion {
    if (niveles.length < 1 || niveles.length > MAXIMO_DE_NIVELES) {
      throw new Error('Los niveles de aprobación son uno o dos.');
    }
    const [primero, segundo] = niveles;
    if (segundo && (segundo.desdeCentavos <= primero!.desdeCentavos || segundo.aprobadores < primero!.aprobadores)) {
      throw new Error('Los niveles deben crecer en monto y no bajar en aprobadores.');
    }
    return new NivelesDeAprobacion(niveles);
  }

  /** El nivel más alto cuyo «desde» alcanza el acumulado. */
  para(acumuladoCentavos: number): NivelAlcanzado {
    const alcanzados = this.niveles.filter((nivel) => acumuladoCentavos >= nivel.desdeCentavos);
    const ultimo = alcanzados.at(-1);
    return ultimo ? { aprobadores: ultimo.aprobadores, nivel: alcanzados.length } : { aprobadores: 0, nivel: null };
  }
}
