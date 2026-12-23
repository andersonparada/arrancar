import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import type { BaseDeLaCosecha } from './base-de-la-cosecha.js';
import { contratoCubre } from './cobertura-de-contrato.js';
import { finEfectivo } from './reglas-de-renta-en-especie.js';
import { aTexto } from './reglas-de-renta-por-cosecha.js';
import { cantidadEnDiezmilesimas } from './renta-en-especie.js';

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

const rigeEn = (contrato: ContratoDeRenta, fecha: string): boolean =>
  contrato.fechaDeInicio <= fecha && finEfectivo(contrato) >= fecha;

/** El contrato que venció más tarde antes de la fecha; con empate, el de menor número. Nulo si ninguno había vencido. */
function ultimoVencidoAntesDe(contratos: readonly ContratoDeRenta[], fecha: string): ContratoDeRenta | null {
  const vencidos = contratos.filter((contrato) => finEfectivo(contrato) < fecha);
  const ordenados = [...vencidos].sort((a, b) => finEfectivo(b).localeCompare(finEfectivo(a)) || a.numero - b.numero);
  return ordenados[0] ?? null;
}

/** Los contratos a los que cuenta la cosecha de un día: los que regían ese día o, si ninguno, el último que venció antes. */
function contratosDelDia(contratos: readonly ContratoDeRenta[], fecha: string) {
  const vigentes = contratos.filter((contrato) => rigeEn(contrato, fecha));
  if (vigentes.length > 0) return { cuentan: vigentes, fuera: null };
  const anterior = ultimoVencidoAntesDe(contratos, fecha);
  return { cuentan: anterior ? [anterior] : [], fuera: anterior };
}

/** Una parcela del ciclo con su área sembrada, que reparte la cosecha que no dice de qué parcela salió. */
export interface ParcelaDeLaCosecha {
  parcelaId: string;
  areaSembradaCentesimas: number;
}

export interface EntradaDeLaBase {
  contratos: readonly ContratoDeRenta[];
  cosechas: readonly CosechaDelDia[];
  parcelas: readonly ParcelaDeLaCosecha[];
  base: BaseDeLaCosecha;
}

/** Lo cosechado que cuenta para un contrato: lo anotado en sus parcelas más lo repartido por área. */
export interface CosechadoDeUnContrato {
  /** Nulo si el ciclo no tiene cosechas del artículo. */
  total: string | null;
  anotado: string;
  repartido: string;
  fuera: CosechaFueraDeContrato[];
}

/**
 * La parcela de la que se sabe que salió la cosecha: con una sola parcela en el ciclo, esa; con varias, la anotada,
 * salvo que la base sea el área sembrada. Nula: se reparte por área.
 */
function parcelaConocida(cosecha: CosechaDelDia, { parcelas, base }: EntradaDeLaBase): string | null {
  if (parcelas.length === 1) return parcelas[0]!.parcelaId;
  return base === 'parcela_anotada' ? cosecha.parcelaId : null;
}

/** Si la cosecha de una parcela cuenta para el contrato, y si cayó fuera de su vigencia. */
function parteQueCuenta(entrada: {
  contrato: ContratoDeRenta;
  fecha: string;
  parcelaId: string;
  contratos: readonly ContratoDeRenta[];
}): { fuera: CosechaFueraDeContrato | null } | null {
  const { contrato, fecha, parcelaId } = entrada;
  if (!contratoCubre(contrato, parcelaId)) return null;
  const delaParcela = entrada.contratos.filter((c) => contratoCubre(c, parcelaId));
  const dia = contratosDelDia(delaParcela, fecha);
  if (!dia.cuentan.some((cuenta) => cuenta.contratoId === contrato.contratoId)) return null;
  const { contratoId, numero } = contrato;
  return { fuera: dia.fuera ? { fecha, contratoId, numero, parcelaId } : null };
}

/** Acumula sin truncar: lo anotado en diezmilésimas y lo repartido como numerador sobre el área total. */
class Acumulado {
  anotado = 0n;
  repartidoPorArea = 0n;
  private readonly fuera = new Map<string, CosechaFueraDeContrato>();

  constructor(
    private readonly contrato: ContratoDeRenta,
    private readonly entrada: EntradaDeLaBase,
  ) {}

  sumar(cosecha: CosechaDelDia): void {
    const cantidad = cantidadEnDiezmilesimas(cosecha.cantidad);
    const conocida = parcelaConocida(cosecha, this.entrada);
    if (conocida !== null) {
      if (this.cuenta(cosecha.fecha, conocida)) this.anotado += cantidad;
      return;
    }
    for (const { parcelaId, areaSembradaCentesimas } of this.entrada.parcelas)
      if (this.cuenta(cosecha.fecha, parcelaId)) this.repartidoPorArea += cantidad * BigInt(areaSembradaCentesimas);
  }

  /** La parte anotada entra exacta; la repartida se trunca una sola vez, al final. */
  resultado(): CosechadoDeUnContrato {
    const areaTotal = this.entrada.parcelas.reduce((suma, p) => suma + p.areaSembradaCentesimas, 0);
    const repartido = areaTotal === 0 ? 0n : this.repartidoPorArea / BigInt(areaTotal);
    return {
      total: aTexto(this.anotado + repartido),
      anotado: aTexto(this.anotado),
      repartido: aTexto(repartido),
      fuera: [...this.fuera.values()],
    };
  }

  private cuenta(fecha: string, parcelaId: string): boolean {
    const { contrato } = this;
    const parte = parteQueCuenta({ contrato, fecha, parcelaId, contratos: this.entrada.contratos });
    if (parte?.fuera) this.fuera.set(`${fecha} ${parcelaId}`, parte.fuera);
    return parte !== null;
  }
}

/**
 * Lo cosechado que cuenta para el porcentaje de un contrato (`diseno-cultivos.md` §5.11 y las respuestas del 2026-12-15
 * y del 2026-12-23). Se decide cosecha por cosecha: la que tiene parcela anotada cuenta entera para los contratos de esa
 * parcela que rigen ese día (si ninguno rige, para el último vencido de ella, y se informa); la que no, se reparte entre
 * todas las parcelas del ciclo por su área sembrada, con las mismas reglas de vigencia. Una parcela sin contrato (tierra
 * propia) no cuenta para nadie y no avisa. Es la única cuenta para anotar la renta, cerrar y anular.
 */
export function cosechadoDelContrato(contrato: ContratoDeRenta, entrada: EntradaDeLaBase): CosechadoDeUnContrato {
  const acumulado = new Acumulado(contrato, entrada);
  for (const cosecha of entrada.cosechas) acumulado.sumar(cosecha);
  const resultado = acumulado.resultado();
  return entrada.cosechas.length === 0 ? { ...resultado, total: null } : resultado;
}
