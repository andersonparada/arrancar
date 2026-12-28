import type { AvisoDeRecibo } from '../../dominio/calculo/salida.js';
import type { PlanillaDeLaPrestacion } from '../prestacion-anual/puertos.js';

export interface PersonaDelResumenDto {
  trabajadorId: string;
  nombre: string;
  estado: 'por_pagar' | 'ya_pagada' | 'sin_datos';
  avisos: AvisoDeRecibo[];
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
