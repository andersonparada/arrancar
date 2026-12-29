import { DE_LA_PERSONA, DE_VENTAS, type Bolsa, type RenglonParaRepartir, type TrabajoDeLaPersona } from './tipos.js';

/** El trabajo de la persona en el orden en que se reparten los centavos (fecha y orden de tarjeta), con sus índices. */
export class TrabajoOrdenado {
  readonly renglones: readonly RenglonParaRepartir[];

  constructor(readonly trabajo: TrabajoDeLaPersona) {
    this.renglones = [...trabajo.renglones].sort(
      (a, b) =>
        a.tarjeta.fecha.localeCompare(b.tarjeta.fecha) ||
        a.tarjeta.orden - b.tarjeta.orden ||
        a.tarjeta.tarjetaId.localeCompare(b.tarjeta.tarjetaId),
    );
  }

  novedad(id: string) {
    return this.trabajo.novedades.find((novedad) => novedad.id === id);
  }

  renglon(id: string | null) {
    return this.renglones.find(({ renglonId }) => renglonId === id);
  }

  deLaNovedad(id: string) {
    return this.renglones.filter(({ novedadId }) => novedadId === id);
  }

  deLaAsistencia(id: string) {
    return this.renglones.filter(({ asistenciaId }) => asistenciaId === id);
  }

  deLaFecha(fecha: string) {
    return this.renglones.filter(({ tarjeta }) => tarjeta.fecha === fecha);
  }

  /** La bolsa con sus tarjetas en el orden del trabajo y lo de la persona al final: así se desempatan los centavos. */
  ordenar(bolsa: ReadonlyMap<string, number>): Bolsa {
    const orden = [...this.renglones.map(({ tarjeta }) => tarjeta.tarjetaId), DE_LA_PERSONA, DE_VENTAS];
    return new Map(orden.flatMap((clave) => (bolsa.has(clave) ? [[clave, bolsa.get(clave)!] as const] : [])));
  }
}

/** Los pesos por parte del día de unos renglones. */
export const porParte = (renglones: readonly RenglonParaRepartir[]): Bolsa =>
  new Map(renglones.map(({ tarjeta, parte }) => [tarjeta.tarjetaId, parte]));
