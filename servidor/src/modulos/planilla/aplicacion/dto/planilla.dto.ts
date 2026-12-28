import type { EstadoDePlanilla, TipoDePlanilla } from '../../dominio/datos-de-planilla.js';

/**
 * Quién mira: si ve montos (`planilla.montos.ver`); sin ellos los totales salen en blanco (S6). Si no ve embargos
 * (`planilla.embargos.ver`, P-14), el recibo no dice de qué clase son los descuentos judiciales; las rutas siempre lo llenan.
 */
export interface VistaDeMontos {
  verMontos: boolean;
  verEmbargos?: boolean;
  /** Si puede ver las novedades: las ausencias, y entre ellas la suspensión del IGSS, que es un dato de salud. */
  verNovedades?: boolean;
}

/** El día en que se entregó el último pago de una planilla pagada; `varias` si hubo entregas en días distintos. */
export interface EntregaDePlanilla {
  fecha: string;
  varias: boolean;
}

/** Una planilla como la ve la pantalla. Los totales van como texto con dos decimales, o `null` sin permiso de ver montos. */
export interface PlanillaDto {
  id: string;
  numero: number;
  anio: number;
  grupoDePagoId: string;
  tipo: TipoDePlanilla;
  complementaA: string | null;
  /** Solo en las de Bono 14 y aguinaldo: primer día del período que pagan. */
  periodoDePrestacion?: string | null;
  desde: string;
  hasta: string;
  fechaDePago: string;
  /** Solo al pedir una planilla pagada; `fechaDePago` es la prevista. */
  entrega?: EntregaDePlanilla;
  fechaDeDevengo: string;
  mesDeSeguridadSocial: string;
  estado: EstadoDePlanilla;
  calculadaEn: string | null;
  aprobadaEn: string | null;
  /** Con él la pantalla de pagar avisa a quien aprobó que también la va a pagar. */
  aprobadaPor?: string | null;
  anuladaEn: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  motivoBajoMinimo: string | null;
  motivoSinDocumento: string | null;
  aprobadaPorLaMismaPersona: boolean;
  localidadId: string | null;
  totalDevengado: string | null;
  totalDescuentos: string | null;
  totalNeto: string | null;
  totalAportes: string | null;
  totalProvisiones: string | null;
  /** Lo que va como reintegro de descuentos dentro de lo devengado: no es costo de la empresa. */
  totalReintegros: string | null;
}

/** Lo que se escribe para crear una planilla ordinaria o de vacaciones; la fecha de pago y el mes del IGSS salen del período si faltan. */
export interface SolicitudDePlanilla {
  grupoDePagoId: string;
  /** Sin él, ordinaria. */
  tipo?: 'ordinaria' | 'vacaciones';
  desde: string;
  hasta: string;
  fechaDePago?: string | null;
  mesDeSeguridadSocial?: string | null;
}

/** El período que sigue en un grupo y las fechas que se sugieren para crear su planilla. */
export interface SugerenciaDePlanilla {
  grupoDePagoId: string;
  desde: string;
  hasta: string;
  fechaDePago: string;
  mesDeSeguridadSocial: string;
  /** El día desde el que la empresa lleva su planilla aquí; una planilla que lo cruce paga lo que ya se pagó fuera. */
  inicioDeLaEmpresa: string | null;
  /** El grupo todavía no tiene ninguna planilla ordinaria. */
  primeraDelGrupo: boolean;
  /** Solo en la primera: el día anotado más antiguo desde el inicio de la empresa. */
  primerDiaAnotado: string | null;
}

export interface FiltroDePlanillas {
  grupoDePagoId?: string;
  estado?: EstadoDePlanilla;
  anio?: number;
}

/** El único lugar donde se decide qué cifras de una planilla ve cada quien: sin `montos.ver`, los totales salen en `null`. */
export function proyectarMontosDePlanilla<T extends PlanillaDto>(planilla: T, vista: VistaDeMontos): T {
  if (vista.verMontos) return planilla;
  return {
    ...planilla,
    totalDevengado: null,
    totalDescuentos: null,
    totalNeto: null,
    totalAportes: null,
    totalProvisiones: null,
    totalReintegros: null,
  };
}
