import { CLAVES_DE_COMISION } from '../calculo/comision.js';
import type { LineaCalculada } from '../calculo/salida.js';
import { sumarDias } from '../periodos-de-planilla.js';
import { pesosDeLaBonificacion, type RepartoDeLosDias } from './bonificacion.js';
import { pesosDeLaCarga } from './cargas.js';
import { repartirComplemento } from './complementos.js';
import { esIngreso, esSalario, Ganado } from './ganado.js';
import { pesosDeLaNovedad } from './lineas-directas.js';
import { acumular, repartirPorPesos, totalDe } from './por-pesos.js';
import { DE_LA_PERSONA, DE_VENTAS, type Bolsa, type ReciboPorRepartir } from './tipos.js';
import { porParte, type TrabajoOrdenado } from './trabajo-ordenado.js';

const DIEZMILESIMAS = 10_000;

const esDescanso = ({ claveDeSistema }: LineaCalculada): boolean =>
  claveDeSistema === 'septimo_dia' || claveDeSistema === 'asueto_pagado';

/** La fecha la llevan los complementos; también el asueto y el primer día pagados dentro de una suspensión. */
const esComplemento = ({ fecha, claveDeSistema }: LineaCalculada): boolean =>
  Boolean(fecha) && claveDeSistema !== 'asueto_pagado' && claveDeSistema !== 'primer_dia_de_incapacidad';

const esDeComision = (linea: LineaCalculada): boolean =>
  esIngreso(linea) && (linea.naturaleza === 'comision' || CLAVES_DE_COMISION.has(linea.claveDeSistema ?? ''));

const esSueldo = ({ claveDeSistema, origen, naturaleza }: LineaCalculada): boolean =>
  claveDeSistema === 'sueldo_ordinario' || (origen === 'condicion' && naturaleza === 'salario_ordinario');

/** Las líneas de un recibo que se van repartiendo, cada una en su bolsa. */
class Reparto {
  readonly bolsas = new Map<LineaCalculada, Bolsa>();
  private readonly trabajo: TrabajoOrdenado;
  private readonly ganado: Ganado;

  constructor(
    private readonly recibo: ReciboPorRepartir,
    trabajo: TrabajoOrdenado,
  ) {
    this.trabajo = trabajo;
    this.ganado = new Ganado(trabajo.trabajo.anteriores);
  }

  private lineas(cumple: (linea: LineaCalculada) => boolean): LineaCalculada[] {
    return this.recibo.lineas.filter(cumple);
  }

  private poner(linea: LineaCalculada, pesos: ReadonlyMap<string, number>): Bolsa {
    const bolsa = repartirPorPesos(linea.monto, pesos);
    this.bolsas.set(linea, bolsa);
    return bolsa;
  }

  /** Jornal, hora, destajo, extra y lo pagado aparte: directo a su labor. */
  directas(): void {
    for (const linea of this.lineas((l) => !this.bolsas.has(l) && l.origen !== 'sistema' && l.novedadId !== null)) {
      if (!esIngreso(linea)) continue;
      const bolsa = this.poner(linea, pesosDeLaNovedad(linea, this.trabajo));
      const fecha = this.trabajo.novedad(linea.novedadId!)?.fecha;
      if (fecha && esSalario(linea)) this.ganado.sumar(fecha, bolsa);
    }
  }

  /** Los dos complementos de una fecha se miden contra lo ganado sin ellos, y después se suman. */
  complementos(): void {
    const repartidos = this.lineas(esComplemento).map((linea) => {
      const bolsa = repartirComplemento(linea, this.trabajo, this.ganado.deLaFecha(linea.fecha!));
      this.bolsas.set(linea, bolsa);
      return { fecha: linea.fecha!, bolsa };
    });
    for (const { fecha, bolsa } of repartidos) this.ganado.sumar(fecha, bolsa);
  }

  /**
   * El sueldo por el período: a cada tarjeta, su parte del día entre los días pagados; el resto, a la persona (todo, si
   * ninguna tarjeta ocupa parte). Nulo si el recibo no paga sueldo: un concepto propio de salario a quien va por jornal
   * no lo es, y su bonificación sigue los días y las labores.
   */
  sueldo(): Bolsa | null {
    const lineas = this.lineas(esSueldo);
    const { periodo, diasPagados } = this.recibo;
    const conSueldo = this.trabajo.renglones.filter(
      (r) => r.conSueldo && r.tarjeta.fecha >= periodo.desde && r.tarjeta.fecha <= periodo.hasta,
    );
    const hayBase = lineas.some(({ claveDeSistema }) => claveDeSistema === 'sueldo_ordinario');
    if (lineas.length === 0 || (!hayBase && conSueldo.length === 0)) return null;
    const dias = porParte(conSueldo);
    const resto = Math.round(Number(diasPagados) * DIEZMILESIMAS) - totalDe(dias);
    if (resto > 0) acumular(dias, new Map([[DE_LA_PERSONA, resto]]));
    for (const linea of lineas) this.poner(linea, dias);
    return dias;
  }

  /** El séptimo sigue lo ganado en su semana; el asueto, lo ganado en la semana que dio su promedio (la anterior). */
  descansos(): void {
    for (const linea of this.lineas((l) => esDescanso(l) && l.semanaDesde !== null)) {
      const desde = linea.claveDeSistema === 'septimo_dia' ? linea.semanaDesde! : sumarDias(linea.semanaDesde!, -7);
      this.poner(linea, this.trabajo.ordenar(this.ganado.deLaSemana(desde)));
    }
  }

  bonificacion(diasDelSueldo: Bolsa | null): void {
    const pagadosSinTrabajo = this.lineas(
      (l) => (l.origen === 'sistema' || esDescanso(l)) && esSalario(l) && !esComplemento(l) && l.cantidad !== null,
    ).map((linea) => ({ linea, bolsa: this.bolsas.get(linea) ?? new Map<string, number>() }));
    const datos: RepartoDeLosDias = {
      trabajo: this.trabajo,
      ganado: this.ganado,
      pagadosSinTrabajo,
      diasDelSueldo,
    };
    for (const linea of this.lineas((l) => l.claveDeSistema === 'bonificacion_incentivo')) {
      this.poner(linea, pesosDeLaBonificacion(datos));
    }
  }

  /** La comisión, con su sexta parte, su asueto y su complemento, es siempre gasto de ventas (PL-COM). */
  comisiones(): void {
    for (const linea of this.lineas(esDeComision)) this.poner(linea, new Map([[DE_VENTAS, 1]]));
  }

  /** Cuota patronal y provisiones, sobre lo ya repartido; y todo lo que quedó, a la persona. */
  cargasYResto(): void {
    const ingresos = this.lineas(esIngreso).map((linea) => ({
      linea,
      bolsa: this.bolsas.get(linea) ?? new Map([[DE_LA_PERSONA, linea.monto]]),
    }));
    for (const linea of this.lineas((l) => !this.bolsas.has(l))) {
      this.poner(linea, esIngreso(linea) ? new Map() : pesosDeLaCarga(linea, ingresos, this.trabajo));
    }
  }
}

/**
 * Cómo se reparte cada línea del recibo entre las tarjetas del día y la persona (PL-DIA §13). El orden importa: cada paso
 * pesa con lo que repartieron los anteriores.
 */
export function repartirLasLineas(recibo: ReciboPorRepartir, trabajo: TrabajoOrdenado): Map<LineaCalculada, Bolsa> {
  const reparto = new Reparto(recibo, trabajo);
  reparto.comisiones();
  reparto.directas();
  reparto.complementos();
  const diasDelSueldo = reparto.sueldo();
  reparto.descansos();
  reparto.bonificacion(diasDelSueldo);
  reparto.cargasYResto();
  return reparto.bolsas;
}
