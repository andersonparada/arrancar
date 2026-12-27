import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { AvisoDeSalida, EstadoDeRegistro } from './compras.api';
import type { DocumentoDeRespaldo } from './documentos-de-respaldo.api';
import type { ForzadoDeRetiro, Venta } from './ventas.api';

export type TipoDeBaja =
  'venta' | 'muerte' | 'robo' | 'extravio' | 'consumo_interno' | 'donacion' | 'devolucion_al_propietario';

export type CausaDeBaja =
  | 'enfermedad'
  | 'accidente'
  | 'parto'
  | 'depredador'
  | 'rayo'
  | 'intoxicacion'
  | 'sacrificio_sanitario'
  | 'eutanasia'
  | 'desconocida'
  | 'otra';

/** Cuánto respaldo tiene una baja, calculado por el servidor. */
export type SoporteDeBaja = 'suficiente' | 'debil' | 'sin_soporte' | 'no_aplica';

/** Una baja tal como la manda el servidor. */
export interface Baja {
  id: string;
  animalId: string | null;
  animalArete: string | null;
  loteId: string | null;
  cabezas: number;
  categoria: string | null;
  fecha: string;
  tipo: TipoDeBaja;
  ventaId: string | null;
  ventaNumero: number | null;
  causa: CausaDeBaja | null;
  detalleDeCausa: string | null;
  pesoKg: string | null;
  retiroForzado: boolean;
  estado: EstadoDeRegistro;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  observaciones: string | null;
  soporte: SoporteDeBaja;
}

export interface FichaDeBaja extends Baja {
  documentos: DocumentoDeRespaldo[];
  venta: Pick<Venta, 'id' | 'numero' | 'anioDeNumero' | 'fecha' | 'cliente' | 'cabezas'> | null;
}

/** Sale un animal, o cabezas de un lote (con su clave de captura). */
export type DatosDeBaja = DatosComunesDeBaja &
  ({ animalId: string } | { loteId: string; categoria: string; cabezas: number; claveDeCaptura: string });

export interface DatosComunesDeBaja {
  fecha: string;
  tipo: Exclude<TipoDeBaja, 'venta'>;
  causa: CausaDeBaja | null;
  detalleDeCausa: string | null;
  pesoKg: string | null;
  observaciones: string | null;
  forzarRetiro: ForzadoDeRetiro | null;
}

export interface FiltrosDeBajas {
  localidadId?: string;
  tipo?: TipoDeBaja;
  estado?: EstadoDeRegistro;
  desde?: string;
  hasta?: string;
  sinSoporte?: boolean;
}

const RUTA = '/ganaderia/bajas';

export class ApiBajas {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDeBajas = {}) {
    return this.http.obtener<Baja[]>(RUTA, { ...filtros });
  }

  obtener(id: string) {
    return this.http.obtener<FichaDeBaja>(`${RUTA}/${id}`);
  }

  registrar(datos: DatosDeBaja) {
    return this.http.crear<{ baja: FichaDeBaja; avisos: AvisoDeSalida[] }>(RUTA, datos);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<FichaDeBaja>(`${RUTA}/${id}/anulacion`, { motivo });
  }
}

export const apiBajas = new ApiBajas(clienteHttp);
