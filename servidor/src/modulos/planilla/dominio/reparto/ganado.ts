import { definicionDeNaturaleza } from '../naturalezas.js';
import type { LineaCalculada } from '../calculo/salida.js';
import { sumarDias } from '../periodos-de-planilla.js';
import { acumular } from './por-pesos.js';
import { DE_LA_PERSONA, type Bolsa, type GanadoAntes } from './tipos.js';

/** ¿La línea es salario que la labor gana: entra en las bases de salario? */
export const esSalario = ({ naturaleza }: LineaCalculada): boolean =>
  naturaleza === 'salario_ordinario' || naturaleza === 'salario_extraordinario';

export const esIngreso = ({ naturaleza }: LineaCalculada): boolean =>
  definicionDeNaturaleza(naturaleza)?.tipo === 'ingreso';

/**
 * Lo que cada tarjeta ganó en cada fecha según este recibo. Lo que ya repartieron otras planillas va aparte: solo pesa en
 * el séptimo y el asueto de una semana que cruza el período.
 */
export class Ganado {
  private readonly propio = new Map<string, Bolsa>();
  private readonly antes = new Map<string, Bolsa>();

  constructor(anteriores: readonly GanadoAntes[]) {
    for (const { fecha, tarjetaId, monto } of anteriores) {
      sumarEn(this.antes, fecha, new Map([[tarjetaId ?? DE_LA_PERSONA, monto]]));
    }
  }

  sumar(fecha: string, bolsa: ReadonlyMap<string, number>): void {
    sumarEn(this.propio, fecha, bolsa);
  }

  /** Solo lo de este recibo. */
  deLaFecha(fecha: string): ReadonlyMap<string, number> {
    return this.propio.get(fecha) ?? new Map();
  }

  fechas(): string[] {
    return [...this.propio.keys()].sort();
  }

  /** Lo ganado en los siete días que empiezan en esa fecha, también en otras planillas. */
  deLaSemana(desde: string): Bolsa {
    const total: Bolsa = new Map();
    for (let dia = 0; dia < 7; dia++) {
      const fecha = sumarDias(desde, dia);
      acumular(total, this.deLaFecha(fecha));
      acumular(total, this.antes.get(fecha) ?? new Map());
    }
    return total;
  }
}

function sumarEn(porFecha: Map<string, Bolsa>, fecha: string, bolsa: ReadonlyMap<string, number>): void {
  const actual = porFecha.get(fecha) ?? new Map<string, number>();
  acumular(actual, bolsa);
  porFecha.set(fecha, actual);
}
