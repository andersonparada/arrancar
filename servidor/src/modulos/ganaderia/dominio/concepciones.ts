import { sumarDias } from './edad.js';
import type { HistoriaPorFinca, PartoDeFinca } from './historia-por-finca.js';
import { cuentaComoParto } from './reglas-del-parto.js';

/** Una preñez que empezó en `fecha`, con el parto que abrió ese intervalo y desde dónde se cuentan sus servicios. */
export interface Concepcion {
  fecha: string;
  /** El día que se supo: el diagnóstico positivo o el parto. Los servicios se cuentan hasta él. */
  confirmadaEl: string;
  partoQueAbre: PartoDeFinca | null;
  /** Solo cuentan los servicios posteriores a esta fecha (el parto, el aborto o el diagnóstico vacío anterior). */
  servicioDespuesDe: string | null;
}

export interface RecorridoDeLaHistoria {
  concepciones: Concepcion[];
  /** Hay una preñez confirmada que aún no termina en parto ni aborto. */
  prenadaAlCierre: boolean;
  ultimoParto: PartoDeFinca | null;
}

type Suceso =
  | { fecha: string; clase: 'prenada'; diasDeGestacion: number | null }
  | { fecha: string; clase: 'vacia' | 'aborto' }
  | { fecha: string; clase: 'parto'; parto: PartoDeFinca };

function sucesosDe(historia: HistoriaPorFinca): Suceso[] {
  const partos = historia.partos.map((parto): Suceso =>
    cuentaComoParto(parto.tipo)
      ? { fecha: parto.fecha, clase: 'parto', parto }
      : { fecha: parto.fecha, clase: 'aborto' },
  );
  const diagnosticos = historia.diagnosticos.flatMap((d): Suceso[] => {
    if (d.resultado === 'prenada') return [{ fecha: d.fecha, clase: 'prenada', diasDeGestacion: d.diasDeGestacion }];
    return d.resultado === 'vacia' ? [{ fecha: d.fecha, clase: 'vacia' }] : [];
  });
  return [...partos, ...diagnosticos].sort((a, b) => a.fecha.localeCompare(b.fecha));
}

class Recorrido implements RecorridoDeLaHistoria {
  concepciones: Concepcion[] = [];
  prenadaAlCierre = false;
  ultimoParto: PartoDeFinca | null = null;
  private servicioDespuesDe: string | null = null;

  constructor(private readonly gestacionDeLaEspecie: number | null) {}

  aplicar(suceso: Suceso): void {
    if (suceso.clase === 'prenada') return this.diagnosticoPositivo(suceso);
    if (suceso.clase === 'parto') this.parto(suceso.fecha, suceso.parto);
    this.prenadaAlCierre = false;
    this.servicioDespuesDe = suceso.clase === 'vacia' ? sumarDias(suceso.fecha, -1) : suceso.fecha;
  }

  private diagnosticoPositivo({ fecha, diasDeGestacion }: { fecha: string; diasDeGestacion: number | null }): void {
    if (this.prenadaAlCierre) return;
    this.concebir(sumarDias(fecha, -(diasDeGestacion ?? 0)), fecha);
    this.prenadaAlCierre = true;
  }

  /** El parto sin diagnóstico positivo antes: la concepción sale de la gestación de la especie. */
  private parto(fecha: string, parto: PartoDeFinca): void {
    if (!this.prenadaAlCierre && this.gestacionDeLaEspecie !== null)
      this.concebir(sumarDias(fecha, -this.gestacionDeLaEspecie), fecha);
    this.ultimoParto = parto;
  }

  private concebir(fecha: string, confirmadaEl: string): void {
    this.concepciones.push({
      ...{ fecha, confirmadaEl },
      ...{ partoQueAbre: this.ultimoParto, servicioDespuesDe: this.servicioDespuesDe },
    });
  }
}

/**
 * Recorre la historia en orden y arma las concepciones: la que confirma un diagnóstico positivo (su fecha menos los días
 * de gestación que traía) o, si el parto llegó sin diagnóstico, el parto menos la gestación de la especie. Un parto, un
 * aborto o un diagnóstico vacío cierran el ciclo de servicios.
 */
export function recorrerLaHistoria(
  historia: HistoriaPorFinca,
  gestacionDeLaEspecie: number | null,
): RecorridoDeLaHistoria {
  const recorrido = new Recorrido(gestacionDeLaEspecie);
  sucesosDe(historia).forEach((suceso) => recorrido.aplicar(suceso));
  return recorrido;
}
