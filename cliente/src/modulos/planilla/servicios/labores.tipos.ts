export type FormaDePagoDeLabor = 'dia' | 'hora' | 'destajo';
export type CantidadPropuesta = 'por_persona' | 'total_del_grupo';
export type DestinoDeLabor = 'administracion' | 'ventas' | 'produccion' | 'comun_del_campo';
export type ActividadDeLabor = 'agricola' | 'no_agricola' | 'exportadora_maquila';

/** Lo que se escribe de una labor. */
export interface DatosDeLabor {
  nombre: string;
  /** Nulo: el de la persona. */
  destinoDelCosto: DestinoDeLabor | null;
  /** Nulo: la de la persona. */
  actividad: ActividadDeLabor | null;
  construccionOMejora: boolean;
  peligrosa: boolean;
  /** La labor de Cultivos con la que se enlaza al guardar. */
  tipoDeLaborId?: string | null;
}

/** Lo que se escribe de una forma de pago. Sin `conceptoId`, el servidor conserva o pone el de ley. */
export interface DatosDeForma {
  variante: string | null;
  forma: FormaDePagoDeLabor;
  unidad: string | null;
  medida: string | null;
  usaJornalDeLaPersona: boolean;
  seSumaAlDia: boolean;
  cantidadPropuesta: CantidadPropuesta;
  m2PorUnidad: string | null;
  predeterminada: boolean;
}

/** El precio que rige hoy, general (`localidadId` nulo) o de una finca. `precio` es nulo sin permiso de verlo. */
export interface PrecioRige {
  id: string;
  localidadId: string | null;
  localidadNombre: string | null;
  precio: string | null;
  vigenteDesde: string;
}

export interface FormaDeLabor extends DatosDeForma {
  id: string;
  laborId: string;
  conceptoId: string;
  conceptoNombre: string;
  activo: boolean;
  preciosVigentes: PrecioRige[];
  /** El siguiente precio ya cargado para después de hoy. */
  preciosProximos: PrecioRige[];
}

export interface Labor extends DatosDeLabor {
  id: string;
  /** Al enlazarla: fechas de días ya anotados que se quedaron sin siembra. */
  diasSinSiembra?: string[];
  activo: boolean;
  formas: FormaDeLabor[];
}

/** Lo que se escribe de un precio. */
export interface DatosDePrecio {
  formaDeLaborId: string;
  localidadId: string | null;
  precio: string;
  vigenteDesde: string;
  motivo: string | null;
  acuerdoFirmadoEn: string | null;
}

/** Un precio del historial. */
export interface PrecioDeLabor {
  id: string;
  formaDeLaborId: string;
  localidadId: string | null;
  localidadNombre: string | null;
  precio: string;
  vigenteDesde: string;
  motivo: string | null;
  acuerdoFirmadoEn: string | null;
  estado: 'vigente' | 'anulado';
  motivoDeAnulacion: string | null;
}

export interface AvisoDePrecio {
  codigo: string;
  mensaje: string;
}

export interface PrecioPuesto {
  precio: Omit<PrecioDeLabor, 'precio'> & { precio: string | null };
  avisos: AvisoDePrecio[];
}

/** Un precio por día o por hora que ya queda, o va a quedar, bajo el mínimo. */
export interface PrecioQueNoAlcanza {
  formaDeLaborId: string;
  laborId: string;
  labor: string;
  variante: string | null;
  forma: FormaDePagoDeLabor;
  localidadId: string | null;
  localidadNombre: string | null;
  precio: string;
  minimoDiario: string;
  /** Solo en los precios por hora: lo que dan en el día y el precio por hora que alcanzaría. */
  porHora: { horas: number; enElDia: string; haceFalta: string } | null;
  desde: string;
}

/** Lo que se necesita para preguntar «¿En qué se trabaja?». */
export interface EnlacesDeLabores {
  preguntar: boolean;
  libres: { tipoDeLaborId: string; nombre: string }[];
  enlazadas: { tipoDeLaborId: string; nombre: string; laborId: string }[];
}
