import type { CantidadDeAprobadores, NivelesDeAprobacion } from './niveles-de-aprobacion.js';
import { periodoDeAcumulado, type AcumularPor, type PeriodoDeAcumulado } from './periodo-de-acumulado.js';

/** Qué se registra: un cheque, una nota de débito o una transferencia entre cuentas propias. */
export type TipoDeAprobacion = 'cheque' | 'nota_de_debito' | 'transferencia';

/** Lo que dicen las variables `bancos.aprobaciones.*` de la empresa. */
export interface ReglasDeAprobacion {
  cheques: boolean;
  notasDeDebito: boolean;
  transferencias: boolean;
  niveles: NivelesDeAprobacion;
  acumularPor: AcumularPor;
}

/** Cuántas personas piden el pago, por qué nivel y con qué suma; `aprobadores` 0 es «no pide aprobación». */
export interface DecisionDeAprobacion {
  aprobadores: CantidadDeAprobadores;
  nivel: number | null;
  /** La suma, siempre en quetzales (el umbral es uno solo, en quetzales). */
  acumuladoCentavos: number;
  /** Lo que vale el pago en quetzales. */
  montoEnQuetzalesCentavos: number;
}

/** El pago que se mira. `pideElConcepto` solo cuenta en las notas de débito. */
export interface PagoAMirar {
  tipo: TipoDeAprobacion;
  pideElConcepto: boolean;
}

/**
 * Decide si un pago pasa por aprobación y de cuántas personas (`docs/modulos/diseno-bancos-aprobaciones-tarjeta-y-cp-ap.md`
 * §3.2 y §3.4). Es de dominio puro: la suma de lo ya pagado o pedido al mismo beneficiario la trae quien lo usa.
 */
export class EvaluadorDeAprobacion {
  constructor(private readonly reglas: ReglasDeAprobacion) {}

  /** Si el pago podría pedir aprobación: su tipo está encendido y, en una nota de débito, su concepto la pide. */
  podriaPedirla({ tipo, pideElConcepto }: PagoAMirar): boolean {
    if (tipo === 'cheque') return this.reglas.cheques;
    if (tipo === 'nota_de_debito') return this.reglas.notasDeDebito && pideElConcepto;
    return this.reglas.transferencias;
  }

  /** El período en que se suman los pagos al mismo beneficiario; `null` si cada pago se mira solo. */
  periodo(fecha: string): PeriodoDeAcumulado | null {
    return periodoDeAcumulado(fecha, this.reglas.acumularPor);
  }

  /** El nivel sale del acumulado (el monto nuevo más lo previo del período), no solo del monto; todo en quetzales. */
  decidir({ montoCentavos, previoCentavos }: { montoCentavos: number; previoCentavos: number }): DecisionDeAprobacion {
    const acumuladoCentavos = montoCentavos + previoCentavos;
    return {
      ...this.reglas.niveles.para(acumuladoCentavos),
      acumuladoCentavos,
      montoEnQuetzalesCentavos: montoCentavos,
    };
  }
}

/** La decisión de un pago que no pasa por aprobación. */
export const sinAprobacion = (montoCentavos: number): DecisionDeAprobacion => ({
  aprobadores: 0,
  nivel: null,
  acumuladoCentavos: montoCentavos,
  montoEnQuetzalesCentavos: montoCentavos,
});
