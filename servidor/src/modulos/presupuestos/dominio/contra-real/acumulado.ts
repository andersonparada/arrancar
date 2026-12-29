import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { desplazarMes } from '../meses.js';
import type { Movimiento, PeriodoDelPresupuesto } from './entrada.js';
import type { RealDeFila } from './salida.js';

const anioDe = (mes: string) => Number(mes.slice(0, 4));

/** Los meses del presupuesto y qué años cubre enteros. */
export class Meses {
  readonly lista: string[];

  constructor({ mesInicial, meses }: PeriodoDelPresupuesto) {
    this.lista = Array.from({ length: meses }, (_, numero) => desplazarMes(mesInicial, numero));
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
  private traido = 0;
  private movimientos = 0;

  agregar({ mes, columna, centavos }: Movimiento): void {
    if (centavos === 0) return;
    this.movimientos += 1;
    if (columna === 'apertura') this.traido += centavos;
    else if (columna === 'ajuste') sumarEn(this.ajustes, anioDe(mes), centavos);
    else sumarEn(this.porMes, mes, centavos);
  }

  get vacio(): boolean {
    return this.movimientos === 0;
  }

  /** Meses, apertura y los ajustes de los años que el presupuesto cubre enteros. */
  total(meses: Meses): number {
    const ajustes = [...this.ajustes].filter(([anio]) => meses.cubreEntero(anio));
    return [...this.porMes.values(), ...ajustes.map(([, monto]) => monto)].reduce((a, b) => a + b, this.traido);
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
      ajustes: [...this.ajustes].sort().map(([anio, monto]) => ({
        anio,
        monto: deCentavos(monto),
        sumaEnElTotal: meses.cubreEntero(anio),
      })),
      traidoAlIniciar: deCentavos(this.traido),
      real: real(this.total(meses)),
    };
  }
}
