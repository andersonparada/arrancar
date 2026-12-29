import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { AsuetosCambiadosDesdeElCalculo } from '../dominio/errores-de-asuetos-de-la-planilla.js';
import { PlanillaFueraDeAlcance, PlanillaSinRecibos } from '../dominio/errores-de-planilla.js';
import type { PropiedadesDePlanilla } from '../dominio/planilla.js';
import { planillaParaLeerDe, type CalculadorDeLaPlanilla, type Calculados } from './calculador-de-planilla.js';
import type { ConsultasDeAsuetosDeLaPlanilla } from './puertos/puertos-de-asuetos-de-la-planilla.js';

/** Lo que a una persona le falta por un asueto de la empresa en una planilla aprobada (centavos). */
export interface AsuetoSinPagar {
  trabajadorId: string;
  nombre: string;
  asueto: number;
  septimo: number;
}

/** Un asueto pagado en la planilla cuya fecha no ha llegado. */
export interface AsuetoPorVenir {
  fecha: string;
  personas: string[];
}

const PAGADA = new Set(['aprobada', 'pagada']);

const sumaDe = (lineas: Calculados['recibos'][number]['recibo']['lineas'], clave: string): number =>
  lineas.filter(({ claveDeSistema }) => claveDeSistema === clave).reduce((suma, { monto }) => suma + monto, 0);

export class AsuetosDeLaPlanilla {
  constructor(
    private readonly consultas: ConsultasDeAsuetosDeLaPlanilla,
    private readonly calculador: Pick<CalculadorDeLaPlanilla, 'calcular'>,
  ) {}

  /** @throws AsuetosCambiadosDesdeElCalculo */
  async exigirAlDia({ id }: Readonly<PropiedadesDePlanilla>): Promise<void> {
    if (await this.consultas.cambiaronDespuesDelCalculo(id.valor)) throw new AsuetosCambiadosDesdeElCalculo();
  }

  /** Los asuetos que la planilla paga y todavía no llegan, cada fecha con a quiénes. */
  async porVenir(planillaId: string, hoy: string): Promise<AsuetoPorVenir[]> {
    const porFecha = new Map<string, string[]>();
    for (const { fecha, persona } of await this.consultas.pagadosPorVenir(planillaId, hoy)) {
      porFecha.set(fecha, [...(porFecha.get(fecha) ?? []), persona]);
    }
    return [...porFecha].map(([fecha, personas]) => ({ fecha, personas }));
  }

  conceptoParaElRecargo(): Promise<string | null> {
    return this.consultas.conceptoParaElRecargo();
  }

  /**
   * De una ordinaria aprobada o pagada, lo que pagaría hoy su complementaria por asuetos de la empresa y por el séptimo
   * que suben: se calcula sin guardar nada.
   */
  async sinPagar(operador: Operador, planilla: Readonly<PropiedadesDePlanilla>): Promise<AsuetoSinPagar[]> {
    if (planilla.tipo !== 'ordinaria' || !PAGADA.has(planilla.estado)) return [];
    const faltan = new Set(await this.consultas.porCompletar(planillaParaLeerDe(planilla)));
    if (faltan.size === 0) return [];
    const { recibos } = await this.comoComplementaria(operador, planilla);
    return recibos
      .filter(({ persona }) => faltan.has(persona.trabajadorId))
      .map(({ persona, recibo }) => ({
        trabajadorId: persona.trabajadorId,
        nombre: persona.nombre ?? '',
        asueto: sumaDe(recibo.lineas, 'asueto_pagado'),
        septimo: sumaDe(recibo.lineas, 'septimo_dia'),
      }))
      .filter(({ asueto }) => asueto > 0)
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }

  /** Sin nada que pagar, o sin ver a todos, no hay de qué avisar. */
  private async comoComplementaria(operador: Operador, planilla: Readonly<PropiedadesDePlanilla>) {
    const simulada = { ...planilla, id: Identificador.nuevo<'Planilla'>(), tipo: 'complementaria' as const };
    try {
      return await this.calculador.calcular(operador, simulada);
    } catch (error) {
      if (error instanceof PlanillaSinRecibos || error instanceof PlanillaFueraDeAlcance) return { recibos: [] };
      throw error;
    }
  }
}
