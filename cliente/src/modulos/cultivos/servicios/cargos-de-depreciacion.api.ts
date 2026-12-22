import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Una recomendación del servidor que no impide cargar. */
export interface AvisoDeCargo {
  codigo: 'fecha_movida_a_periodo_abierto' | 'sin_depreciacion_cerrada' | 'origen_anterior_al_inicio';
  mensaje: string;
  fechaOriginal?: string;
}

/** Un cargo por depreciación tal como lo manda el servidor; el dinero va como texto. */
export interface CargoDeDepreciacion {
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

export type MotivoDeNoCarga =
  'mes_sin_cerrar' | 'sin_depreciacion' | 'ya_cargada' | 'campana_no_abierta_en_el_mes' | 'campana_ya_cargada' | null;

/** Un activo de la localidad con su depreciación del mes y adónde se cargaría. */
export interface RenglonDePropuesta {
  activoFijoId: string;
  activoCodigo: string;
  activoDescripcion: string;
  depreciacionDelMes: string;
  cargado: string;
  pendiente: string;
  destino: 'campana' | 'bolsa';
  cicloId: string | null;
  cicloCodigo: string | null;
  rubroId: string | null;
  rubroNombre: string | null;
  motivoDeNoCarga: MotivoDeNoCarga;
}

/** Lo que se cargaría si se confirmara hoy. */
export interface PropuestaDeCargos {
  localidadId: string;
  mes: string;
  fecha: string;
  renglones: RenglonDePropuesta[];
  avisos: AvisoDeCargo[];
}

/** Un activo que se confirma cargar; sin monto el servidor carga todo lo pendiente. */
export interface CargoSolicitado {
  activoFijoId: string;
  cicloId: string | null;
  rubroId: string | null;
  monto: string | null;
}

export interface DatosDeCargos {
  localidadId: string;
  mes: string;
  cargos: CargoSolicitado[];
}

export interface FiltrosDeCargos {
  localidadId?: string | null;
  mes?: string | null;
}

const RUTA = '/cultivos/cargos-por-depreciacion';

/** Solo viaja lo que tiene valor. */
function consultaDe(filtros: FiltrosDeCargos, base: Record<string, string> = {}): Record<string, string> {
  const consulta = { ...base };
  for (const [clave, valor] of Object.entries(filtros)) if (valor) consulta[clave] = valor;
  return consulta;
}

export class ApiCargosDeDepreciacion {
  constructor(private readonly http: ClienteHttp) {}

  /** Con los anulados, para que el historial quede completo. */
  listar(filtros: FiltrosDeCargos = {}) {
    return this.http.obtener<CargoDeDepreciacion[]>(RUTA, consultaDe(filtros, { incluirAnulados: 'true' }));
  }

  proponer(localidadId: string, mes: string) {
    return this.http.obtener<PropuestaDeCargos>(`${RUTA}/propuesta`, { localidadId, mes });
  }

  cargar(datos: DatosDeCargos) {
    return this.http.crear<CargoDeDepreciacion[]>(RUTA, datos);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<CargoDeDepreciacion>(`${RUTA}/${id}/anular`, { motivo });
  }
}

export const apiCargosDeDepreciacion = new ApiCargosDeDepreciacion(clienteHttp);
