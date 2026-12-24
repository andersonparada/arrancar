/**
 * Órdenes que Planilla («El día de la cuadrilla») le envía a Cultivos (`diseno-dia-de-la-cuadrilla.md` §10.1). Corren en la
 * transacción de quien las envía, con la seguridad por fila de su operador, y no exigen permisos de Cultivos: basta el de
 * anotar el día. Con Cultivos apagado, Planilla no las envía.
 */
import type { LugarDeLabor } from './cultivos.contratos.js';

export interface ParcelaParaLabores {
  id: string;
  codigo: string;
  nombre: string;
  areaM2: string | null;
  /** Cómo se lee la labor hecha ahí: «Papaya 2026, Lote 3». */
  texto: string;
}

export interface SiembraParaLabores {
  cicloId: string;
  codigo: string;
  nombre: string;
  cultivo: string;
  /** Cómo se lee la labor hecha en toda la siembra. */
  texto: string;
  parcelas: ParcelaParaLabores[];
}

export interface LugaresParaLabores {
  /** Vacía si en esa fecha las labores de una siembra se anotan en Cultivos. */
  siembras: SiembraParaLabores[];
  /** Los tipos de labor enlazados con una labor de Planilla: solo esas se anotan en una siembra. */
  tiposDeLaborEnlazados: { tipoDeLaborId: string; laborDePlanillaId: string }[];
}

/** De un trabajador de Planilla solo se copia el nombre: ni su DPI ni lo que gana. */
export interface PersonaDeLaLabor {
  trabajadorId: string;
  nombre: string;
  /** Parte del día, de 0 a 1, con hasta cuatro decimales. */
  parte: string;
  horas: string | null;
  unidades: string | null;
}

export interface TarjetaPorRegistrar {
  /** El `id` de la tarjeta del día en Planilla. */
  laborDelDiaId: string;
  laborDePlanillaId: string;
  nombreDeLaLabor: string;
  cicloId: string;
  /** Vacía: toda la siembra. */
  lugares: LugarDeLabor[];
  unidad: string | null;
  personas: PersonaDeLaLabor[];
}

export interface GenteDeLabor {
  laborDelDiaId: string;
  personas: PersonaDeLaLabor[];
}

export interface LaborPorRetirar {
  laborDelDiaId: string;
  motivo: string;
  /** La tarjeta que la reemplaza: si es de la misma siembra, sus aplicaciones pasan a la labor nueva. */
  reemplazadaPor: string | null;
}

export interface OrdenDeLaboresDelDia {
  diaId: string;
  fecha: string;
  localidadId: string;
  tarjetas: TarjetaPorRegistrar[];
  /** La labor se conserva, con su número: solo cambia su gente. */
  cambiarGente: GenteDeLabor[];
  retirar: LaborPorRetirar[];
}

export interface LaboresDelDiaRegistradas {
  labores: { laborDelDiaId: string; laborId: string; numero: string; textoDelLugar: string }[];
  /** Los números de las aplicaciones de insumos que quedaron en una labor anulada y hay que revisar. */
  aplicacionesPorRevisar: string[];
}

export interface TipoDeLaborSinEnlace {
  tipoDeLaborId: string;
  nombre: string;
  unidadSugerida: string | null;
}

export interface EnlaceDeTipoDeLabor {
  tipoDeLaborId: string;
  laborId: string;
}

declare module './mediador.contratos.js' {
  interface OrdenesEntreModulos {
    'cultivos.lugares_para_labores': { datos: { localidadId: string; fecha: string }; respuesta: LugaresParaLabores };
    'cultivos.registrar_labores_del_dia': { datos: OrdenDeLaboresDelDia; respuesta: LaboresDelDiaRegistradas };
    'cultivos.tipos_de_labor_para_planilla': { datos: Record<string, never>; respuesta: TipoDeLaborSinEnlace[] };
    'cultivos.enlazar_tipos_de_labor': {
      datos: { enlaces: EnlaceDeTipoDeLabor[] };
      respuesta: { enlazados: number };
    };
  }
}
