import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { AvisoDeRecibo, EstadoDePlanilla, ResultadoDelCalculo } from './planillas.tipos';

/** Un renglón de «cómo se calculó»: un texto, un rango de fechas o un monto (nulos los que no aplican). */
export interface RenglonDeLaCuenta {
  rotulo: string;
  texto: string | null;
  rango: { desde: string; hasta: string } | null;
  monto: string | null;
}

export interface PersonaDelBono {
  trabajadorId: string;
  nombre: string;
  estado: 'por_pagar' | 'ya_pagada' | 'sin_datos';
  avisos: AvisoDeRecibo[];
  /** Entra con datos incompletos: aprobar pedirá un motivo. */
  porCorregir: boolean;
  cuenta: RenglonDeLaCuenta[];
  /** Los montos llegan en `null` sin el permiso de verlos o sin de dónde calcularlos. */
  aPagar: string | null;
  provisionado: string | null;
  diferencia: string | null;
}

export interface PlanillaDelBono {
  id: string;
  numero: number;
  anio: number;
  grupoDePagoId: string;
  estado: EstadoDePlanilla;
  fechaDePago: string;
}

export interface GrupoDelBono {
  grupoDePagoId: string;
  nombre: string;
  /** El usuario no ve a todas las personas del grupo: otra persona lo prepara. */
  fueraDeAlcance: boolean;
  planillas: PlanillaDelBono[];
  personas: PersonaDelBono[];
}

export interface PersonaFuera {
  trabajadorId: string;
  nombre: string;
  detalle: string;
}

export interface ResumenDelBono {
  periodo: string;
  hasta: string;
  fechaDePagoPropuesta: string;
  /** El período todavía no cierra: las cifras cuentan hasta hoy. */
  estimado: boolean;
  registraProvisiones: boolean;
  grupos: GrupoDelBono[];
  fuera: PersonaFuera[];
}

export interface PreparacionDelBono {
  planillas: ResultadoDelCalculo[];
  gruposFueraDeAlcance: string[];
}

const RUTA = '/planilla/prestaciones/bono_14';

export class ApiPrestaciones {
  constructor(private readonly http: ClienteHttp) {}

  resumenDelBono(periodo: string) {
    return this.http.obtener<ResumenDelBono>(`${RUTA}/${periodo}`);
  }

  prepararBono(periodo: string, fechaDePago: string) {
    return this.http.crear<PreparacionDelBono>(RUTA, { periodo, fechaDePago });
  }
}

export const apiPrestaciones = new ApiPrestaciones(clienteHttp);
