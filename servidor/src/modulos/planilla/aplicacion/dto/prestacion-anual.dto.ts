import type { AvisoDeRecibo } from '../../dominio/calculo/salida.js';
import type { ResultadoDelCalculoDeLaPlanilla } from '../casos-uso/planillas/calcular-planilla.js';
import type { PlanillaDeLaPrestacion } from '../prestacion-anual/puertos.js';
import type { RenglonDeLaCuenta } from '../prestacion-anual/cuenta-de-la-prestacion.js';

export interface PersonaDelResumenDto {
  trabajadorId: string;
  nombre: string;
  estado: 'por_pagar' | 'ya_pagada' | 'sin_datos';
  avisos: AvisoDeRecibo[];
  /** Entra con datos incompletos: aprobar pedirá un motivo. */
  porCorregir: boolean;
  /** Cómo se calculó, renglón por renglón; vacío si no hay de dónde calcular. */
  cuenta: RenglonDeLaCuenta[];
  /** Los montos van en `null` sin el permiso de ver montos o sin de dónde calcularlos. */
  calculado: string | null;
  yaPagado: string | null;
  aPagar: string | null;
  provisionado: string | null;
  /** Lo que falta (positivo) o sobra de la provisión; `null` si la empresa no registra provisiones. */
  diferencia: string | null;
}

export interface GrupoDelResumenDto {
  grupoDePagoId: string;
  nombre: string;
  /** El usuario no ve a todas las personas del grupo: otra persona lo prepara. */
  fueraDeAlcance: boolean;
  planillas: PlanillaDeLaPrestacion[];
  personas: PersonaDelResumenDto[];
}

export interface PersonaFueraDto {
  trabajadorId: string;
  nombre: string;
  motivo: 'terminada_sin_finiquito';
  detalle: string;
}

export interface ResumenDeLaPrestacionDto {
  prestacion: 'bono_14';
  periodo: string;
  hasta: string;
  fechaDePagoPropuesta: string;
  /** El período todavía no cierra: las cifras cuentan hasta hoy. */
  estimado: boolean;
  registraProvisiones: boolean;
  grupos: GrupoDelResumenDto[];
  fuera: PersonaFueraDto[];
}

export interface SolicitudDePreparacion {
  periodo: string;
  /** Sin ella, el último día hábil hasta el 10 de julio. */
  fechaDePago?: string | null | undefined;
}

/** Lo que dejó preparar: cada planilla calculada con lo que respondió su cálculo. */
export interface PreparacionDeBono14Dto {
  planillas: ResultadoDelCalculoDeLaPlanilla[];
  /** Los nombres de los grupos cuya gente el usuario no ve completa. */
  gruposFueraDeAlcance: string[];
}
