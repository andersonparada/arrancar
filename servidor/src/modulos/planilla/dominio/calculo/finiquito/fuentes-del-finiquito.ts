import type { DescuentoDeCalculo } from '../entrada.js';
import type { LineaCalculada, RepartoPorFuente } from '../salida.js';
import {
  disponibleDe,
  repartirDe,
  tomarDe,
  topeEn,
  TODAS_LAS_FUENTES,
  type Disponible,
} from './disponible-del-finiquito.js';
import { fuentesDelEmbargo, type OrdenDeLasFuentes } from './retencion-de-embargos.js';

type DeLaOrden = OrdenDeLasFuentes & Pick<DescuentoDeCalculo, 'id'>;

const sumaDe = (lineas: readonly LineaCalculada[], naturaleza: string): number =>
  lineas
    .filter((linea) => linea.tipo === 'ingreso' && linea.naturaleza === naturaleza)
    .reduce((suma, linea) => suma + linea.monto, 0);

/** La cuota laboral y el ISR, que ya vienen recortados a lo salarial (§37.19, 1). */
const sumaDeCuotaEIsr = (lineas: readonly LineaCalculada[]): number =>
  lineas
    .filter((linea) => linea.naturaleza === 'igss_laboral' || linea.naturaleza === 'isr')
    .reduce((suma, linea) => suma + linea.monto, 0);

/**
 * Lo que queda por fuente en el finiquito (lo salarial, el aguinaldo y el Bono 14, y la indemnización) y lo que cada
 * embargo ha tomado de cada una. Cada orden toma solo de las fuentes que alcanza y, de lo anual, primero el aguinaldo
 * y luego el Bono 14 (PL-8f, §37.11). Es mutable: quien calcula trabaja sobre su copia.
 */
export class FuentesDelFiniquito {
  private constructor(
    private readonly disponible: Disponible,
    private readonly anual: { aguinaldo: number; bono14: number },
    private readonly repartos: Map<string, RepartoPorFuente>,
  ) {}

  /** Las fuentes de las líneas del recibo, ya descontado lo que retuvieron el IGSS y el ISR. */
  static de(lineas: readonly LineaCalculada[], retenidoDeLey: number): FuentesDelFiniquito {
    const disponible = disponibleDe(lineas);
    const deCuotaEIsr = Math.min(retenidoDeLey, sumaDeCuotaEIsr(lineas));
    tomarDe(disponible, deCuotaEIsr, ['salarial']);
    tomarDe(disponible, retenidoDeLey - deCuotaEIsr, TODAS_LAS_FUENTES);
    const aguinaldo = Math.min(sumaDe(lineas, 'aguinaldo'), disponible.anual);
    return new FuentesDelFiniquito(disponible, { aguinaldo, bono14: disponible.anual - aguinaldo }, new Map());
  }

  /** Con lo que quedaba por fuente según la medición guardada; aguinaldo y Bono 14 ya no se distinguen. */
  static desde(restante: Disponible): FuentesDelFiniquito {
    return new FuentesDelFiniquito({ ...restante }, { aguinaldo: restante.anual, bono14: 0 }, new Map());
  }

  copia(): FuentesDelFiniquito {
    return new FuentesDelFiniquito({ ...this.disponible }, { ...this.anual }, new Map(this.repartos));
  }

  /** Lo que queda en cada fuente (una copia: quien la usa puede descontarle). */
  restante(): Disponible {
    return { ...this.disponible };
  }

  /** Lo que la orden puede alcanzar todavía, sumando solo las fuentes que alcanza. */
  alcanzable(descuento: DeLaOrden): number {
    return topeEn(this.disponible, fuentesDelEmbargo(descuento));
  }

  /**
   * Toma `monto` de las fuentes de la orden y lo anota. Lo que no hubiera en ellas (una línea fijada a mano que pasa de
   * lo disponible) se anota como salarial, para que la suma sea siempre el monto de la línea.
   */
  retener(descuento: DeLaOrden, monto: number): RepartoPorFuente {
    const tomado = repartirDe(this.disponible, monto, fuentesDelEmbargo(descuento));
    const deLoAnual = Math.min(tomado.anual, this.anual.aguinaldo);
    this.anual.aguinaldo -= deLoAnual;
    this.anual.bono14 -= tomado.anual - deLoAnual;
    const reparto = {
      salarial: tomado.salarial + (monto - tomado.salarial - tomado.anual - tomado.indemnizacion),
      indemnizacion: tomado.indemnizacion,
      aguinaldo: deLoAnual,
      bono14: tomado.anual - deLoAnual,
    };
    this.repartos.set(descuento.id, reparto);
    return reparto;
  }

  repartoDe(descuentoId: string): RepartoPorFuente | null {
    return this.repartos.get(descuentoId) ?? null;
  }

  /** Lo que los embargos tomaron de lo salarial: es lo único que reduce la capacidad de los voluntarios. */
  salarialTomado(): number {
    return [...this.repartos.values()].reduce((suma, reparto) => suma + reparto.salarial, 0);
  }
}
