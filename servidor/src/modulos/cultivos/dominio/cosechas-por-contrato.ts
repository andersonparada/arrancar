import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import type { BaseDeLaCosecha } from './base-de-la-cosecha.js';
import { finEfectivo } from './reglas-de-renta-en-especie.js';
import { aTexto } from './reglas-de-renta-por-cosecha.js';
import { cantidadEnDiezmilesimas } from './renta-en-especie.js';
import { mandaEl } from './tierra-del-contrato.js';

/** Lo cosechado de un artículo en un día y en una parcela (cuatro decimales); sin parcela anotada va nula. */
export interface CosechaDelDia {
  fecha: string;
  parcelaId: string | null;
  cantidad: string;
}

/** La cosecha de una parcela que no cae en ningún contrato de ella y se carga al último que venció antes. */
export interface CosechaFueraDeContrato {
  fecha: string;
  contratoId: string;
  numero: number;
  parcelaId: string;
}

/** Una parcela del ciclo con su área sembrada, que reparte la cosecha que no dice de qué parcela salió. */
export interface ParcelaDeLaCosecha {
  parcelaId: string;
  areaSembradaCentesimas: number;
}

export interface EntradaDeLaBase {
  cosechas: readonly CosechaDelDia[];
  parcelas: readonly ParcelaDeLaCosecha[];
  base: BaseDeLaCosecha;
}

/** Las cantidades de los días en que el contrato mandaba en algunas parcelas del ciclo y no en todas. */
export interface CosechadoDeDiasMixtos {
  cosechado: string;
  sinParcela: string;
  anotado: string;
  repartido: string;
}

/** Lo cosechado que cuenta para un contrato: lo anotado en sus parcelas más lo repartido por área. */
export interface CosechadoDeUnContrato {
  /** Nulo si el ciclo no tiene cosechas del artículo. */
  total: string | null;
  anotado: string;
  repartido: string;
  diasMixtos: CosechadoDeDiasMixtos;
  fuera: CosechaFueraDeContrato[];
}

const rigeEn = (contrato: ContratoDeRenta, fecha: string): boolean =>
  contrato.fechaDeInicio <= fecha && finEfectivo(contrato) >= fecha;

/**
 * La parcela de la que se sabe que salió la cosecha: con una sola parcela en el ciclo, esa; con varias, la anotada,
 * salvo que la base sea el área sembrada. Nula: se reparte por área.
 */
function parcelaConocida(cosecha: CosechaDelDia, { parcelas, base }: EntradaDeLaBase): string | null {
  if (parcelas.length === 1) return parcelas[0]!.parcelaId;
  return base === 'parcela_anotada' ? cosecha.parcelaId : null;
}

/** Sin truncar: lo anotado en diezmilésimas y lo repartido como numerador sobre el área total. */
interface Suma {
  cosechado: bigint;
  sinParcela: bigint;
  anotado: bigint;
  repartidoPorArea: bigint;
}

const enCero = (): Suma => ({ cosechado: 0n, sinParcela: 0n, anotado: 0n, repartidoPorArea: 0n });

class Acumulado {
  private readonly todo = enCero();
  private readonly mixtos = enCero();
  private readonly fuera = new Map<string, CosechaFueraDeContrato>();

  constructor(
    private readonly contrato: ContratoDeRenta,
    private readonly entrada: EntradaDeLaBase,
  ) {}

  sumar(cosecha: CosechaDelDia): void {
    const cantidad = cantidadEnDiezmilesimas(cosecha.cantidad);
    const parte: Suma = { ...enCero(), cosechado: cantidad, ...this.parteDe(cosecha, cantidad) };
    if (cosecha.parcelaId === null) parte.sinParcela = cantidad;
    const mandadas = this.entrada.parcelas.filter(({ parcelaId }) => this.manda(parcelaId, cosecha.fecha)).length;
    const mixto = mandadas > 0 && mandadas < this.entrada.parcelas.length;
    for (const suma of mixto ? [this.todo, this.mixtos] : [this.todo])
      for (const clave of Object.keys(parte) as (keyof Suma)[]) suma[clave] += parte[clave];
  }

  /** La parte anotada entra exacta; la repartida se trunca una sola vez, al final. */
  resultado(): CosechadoDeUnContrato {
    const todo = this.truncar(this.todo);
    const mixtos = this.truncar(this.mixtos);
    return {
      total: aTexto(this.todo.anotado + todo.repartido),
      anotado: aTexto(this.todo.anotado),
      repartido: aTexto(todo.repartido),
      diasMixtos: {
        cosechado: aTexto(this.mixtos.cosechado),
        sinParcela: aTexto(this.mixtos.sinParcela),
        anotado: aTexto(this.mixtos.anotado),
        repartido: aTexto(mixtos.repartido),
      },
      fuera: [...this.fuera.values()],
    };
  }

  private truncar(suma: Suma): { repartido: bigint } {
    const areaTotal = this.entrada.parcelas.reduce((total, p) => total + p.areaSembradaCentesimas, 0);
    return { repartido: areaTotal === 0 ? 0n : suma.repartidoPorArea / BigInt(areaTotal) };
  }

  /** Lo anotado o repartido de una cosecha que cuenta para el contrato. */
  private parteDe(cosecha: CosechaDelDia, cantidad: bigint): Partial<Suma> {
    const conocida = parcelaConocida(cosecha, this.entrada);
    if (conocida !== null) return { anotado: this.cuenta(conocida, cosecha.fecha) ? cantidad : 0n };
    let repartidoPorArea = 0n;
    for (const { parcelaId, areaSembradaCentesimas } of this.entrada.parcelas)
      if (this.cuenta(parcelaId, cosecha.fecha)) repartidoPorArea += cantidad * BigInt(areaSembradaCentesimas);
    return { repartidoPorArea };
  }

  private manda(parcelaId: string, fecha: string): boolean {
    return mandaEl(this.contrato, parcelaId, fecha);
  }

  /** Como `manda` y, si ese día ya no regía, lo anota para avisarlo. */
  private cuenta(parcelaId: string, fecha: string): boolean {
    if (!this.manda(parcelaId, fecha)) return false;
    const { contratoId, numero } = this.contrato;
    if (!rigeEn(this.contrato, fecha))
      this.fuera.set(`${fecha} ${parcelaId}`, { fecha, contratoId, numero, parcelaId });
    return true;
  }
}

/**
 * Lo cosechado que cuenta para el porcentaje de un contrato (`diseno-cultivos.md` §5.11, CU-7h). Se decide cosecha por
 * cosecha: la que tiene parcela anotada es de esa parcela; la que no, se reparte entre todas las parcelas del ciclo por su
 * área sembrada. La parte de una parcela cuenta si ese día el contrato manda en ella (`tierra-del-contrato.ts`); si ya no
 * regía, cuenta y se informa. Una parcela sin contrato (tierra propia) no cuenta para nadie. Es la única cuenta para
 * anotar la renta, cerrar y anular. El contrato tiene que leerse con las parcelas del ciclo: sin ellas, la base es cero.
 */
export function cosechadoDelContrato(contrato: ContratoDeRenta, entrada: EntradaDeLaBase): CosechadoDeUnContrato {
  const acumulado = new Acumulado(contrato, entrada);
  for (const cosecha of entrada.cosechas) acumulado.sumar(cosecha);
  const resultado = acumulado.resultado();
  return entrada.cosechas.length === 0 ? { ...resultado, total: null } : resultado;
}
