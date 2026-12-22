/** Quién mira: cargar y ver cargos por depreciación es dinero, y exige `cultivos.costos.ver` (S-2). */
export interface VistaDeCargos {
  verCostos: boolean;
}

/** Una recomendación o dato que no impide cargar. */
export interface AvisoDeCargo {
  codigo:
    'fecha_movida_a_periodo_abierto' | 'sin_depreciacion_cerrada' | 'cargado_de_mas' | 'origen_anterior_al_inicio';
  mensaje: string;
  /** La fecha antes de moverla al primer período abierto. */
  fechaOriginal?: string;
}

/** Un activo que el usuario confirma cargar. */
export interface CargoSolicitado {
  activoFijoId: string;
  /**
   * La plantación solo admite su campaña abierta (o nada: la elige el servidor). Un activo dedicado admite uno de sus
   * ciclos `anual` o `productivo`; sin ciclo va a la bolsa común.
   */
  cicloId: string | null;
  /** Por omisión «Otros» (plantación) o «Preparación de tierra» (maquinaria). */
  rubroId: string | null;
  /** Por omisión, lo que falta de la depreciación del mes; con monto el cargo es manual (repartir un activo). */
  monto: string | null;
}

/** Los activos de una localidad y un mes que se cargan juntos, todo o nada. */
export interface SolicitudDeCargos {
  localidadId: string;
  /** El primer día del mes. */
  mes: string;
  cargos: CargoSolicitado[];
}

export interface FiltrosDeCargos {
  localidadId?: string;
  mes?: string;
  activoFijoId?: string;
  cicloId?: string;
  incluirAnulados?: boolean;
}

/** Un cargo tal como se ve en pantalla. El dinero va como texto. */
export interface CargoDto {
  id: string;
  activoFijoId: string;
  activoCodigo: string;
  activoDescripcion: string;
  mes: string;
  fecha: string;
  localidadId: string;
  cicloId: string | null;
  cicloCodigo: string | null;
  rubroId: string;
  rubroNombre: string;
  monto: string;
  forma: 'automatica' | 'manual';
  estado: 'vigente' | 'anulado';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  avisos: AvisoDeCargo[];
}

/** Por qué un activo del mes no se puede cargar todavía; `null` si se puede. */
export type MotivoDeNoCarga =
  | 'cargado_de_mas'
  | 'mes_sin_cerrar'
  | 'sin_depreciacion'
  | 'ya_cargada'
  | 'campana_no_abierta_en_el_mes'
  | 'campana_ya_cargada'
  | null;

/** Un activo de la localidad con su depreciación del mes y adónde se cargaría. */
export interface RenglonDePropuestaDto {
  activoFijoId: string;
  activoCodigo: string;
  activoDescripcion: string;
  /** Lo que depreció Activos fijos en el mes (cero mientras el mes no se cierre allá). */
  depreciacionDelMes: string;
  /** Lo que ya está cargado en vigente, a cualquier destino. */
  cargado: string;
  /** Lo que falta por cargar. */
  pendiente: string;
  /** La plantación va a su campaña; lo demás, a la bolsa común (o a un ciclo si el usuario lo reparte). */
  destino: 'campana' | 'bolsa';
  cicloId: string | null;
  cicloCodigo: string | null;
  rubroId: string | null;
  rubroNombre: string | null;
  motivoDeNoCarga: MotivoDeNoCarga;
}

/** Lo que se cargaría hoy si se confirmara: un renglón por cada activo de la localidad con depreciación. */
export interface PropuestaDeCargosDto {
  localidadId: string;
  mes: string;
  fecha: string;
  renglones: RenglonDePropuestaDto[];
  avisos: AvisoDeCargo[];
}
