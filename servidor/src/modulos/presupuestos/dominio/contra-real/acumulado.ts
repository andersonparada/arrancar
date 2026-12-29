import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { desplazarMes } from '../meses.js';
import type { Movimiento, PeriodoDelPresupuesto } from './entrada.js';
import type { MontoDeUnAnio, RealDeFila } from './salida.js';

const anioDe = (mes: string) => Number(mes.slice(0, 4));

/** Los meses del presupuesto y qué años cubre enteros. */
export class Meses {
  readonly lista: string[];

  constructor({ mesInicial, meses }: PeriodoDelPresupuesto) {
    this.lista = Array.from({ length: meses }, (_, numero) => desplazarMes(mesInicial, numero));
  }

  incluyeEnero(anio: number): boolean {
    return this.lista.includes(`${anio}-01-01`);
  }

  cubreEntero(anio: number): boolean {
    return this.lista.filter((mes) => anioDe(mes) === anio).length === 12;
  }
}

export function sumarEn<Clave>(mapa: Map<Clave, number>, clave: Clave, centavos: number): void {
  mapa.set(clave, (mapa.get(clave) ?? 0) + centavos);
}

/** Lo real de una fila, repartido en meses, ajustes del cierre y apertura. */
export class Acumulado {
  private readonly porMes = new Map<string, number>();
  private readonly ajustes = new Map<number, number>();
  private readonly traido = new Map<number, number>();
  private movimientos = 0;

  agregar({ mes, columna, centavos }: Movimiento): void {
    if (centavos === 0) return;
    this.movimientos += 1;
    if (columna === 'apertura') sumarEn(this.traido, anioDe(mes), centavos);
    else if (columna === 'ajuste') sumarEn(this.ajustes, anioDe(mes), centavos);
    else sumarEn(this.porMes, mes, centavos);
  }

  get vacio(): boolean {
    return this.movimientos === 0;
  }

  /**
   * Los meses, lo que trajo la apertura de los años cuyo enero está presupuestado y los ajustes de los años que el
   * presupuesto cubre enteros.
   */
  total(meses: Meses): number {
    const traido = [...this.traido].filter(([anio]) => meses.incluyeEnero(anio));
    const ajustes = [...this.ajustes].filter(([anio]) => meses.cubreEntero(anio));
    return [...traido, ...ajustes].reduce((suma, [, monto]) => suma + monto, this.sumaDeLosMeses());
  }

  private sumaDeLosMeses(): number {
    return [...this.porMes.values()].reduce((suma, monto) => suma + monto, 0);
  }

  /** Sin comparar, lo real va en `null` y no hay columnas aparte. */
  aSalida(meses: Meses, presupuestado: ReadonlyMap<string, number>, comparado: boolean): RealDeFila {
    const real = (centavos: number) => (comparado ? deCentavos(centavos) : null);
    return {
      porMes: meses.lista.map((mes) => ({
        mes,
        presupuesto: deCentavos(presupuestado.get(mes) ?? 0),
        real: real(this.porMes.get(mes) ?? 0),
      })),
      ajustes: porAnio(this.ajustes, (anio) => meses.cubreEntero(anio)),
      traidoAlIniciar: porAnio(this.traido, (anio) => meses.incluyeEnero(anio)),
      real: real(this.total(meses)),
    };
  }
}

function porAnio(montos: ReadonlyMap<number, number>, suma: (anio: number) => boolean): MontoDeUnAnio[] {
  return [...montos].sort().map(([anio, monto]) => ({ anio, monto: deCentavos(monto), sumaEnElTotal: suma(anio) }));
}
