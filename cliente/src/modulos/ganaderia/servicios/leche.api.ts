import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { Especie } from '../composables/especies';

export type TurnoDeOrdeno = 'manana' | 'tarde' | 'unico';
export type DestinoDeControl = 'venta' | 'terneros' | 'descarte';

/** Los litros que se llevó un comprador. */
export interface EntregaDeLeche {
  id: string;
  compradorId: string | null;
  comprador: string;
  litros: string;
  referencia: string | null;
}

/** Una entrega que se manda: con tercero, el nombre lo pone el servidor. */
export interface DatosDeEntrega {
  compradorId: string | null;
  comprador: string | null;
  litros: string;
  referencia: string | null;
}

/** Los destinos de la leche de un ordeño, en litros (texto con dos decimales). */
export interface DestinosDeLeche {
  litrosEntregados: string;
  litrosATerneros: string;
  litrosConsumoInterno: string;
  litrosDescartados: string;
  litrosMerma: string;
}

/** Un ordeño tal como lo manda el servidor. */
export interface Ordeno extends DestinosDeLeche {
  id: string;
  localidadId: string;
  fecha: string;
  especie: Especie;
  turno: TurnoDeOrdeno;
  hembrasOrdenadas: number | null;
  litrosTotales: string;
  observaciones: string | null;
  entregas: EntregaDeLeche[];
}

/** Lo que se manda al corregir un ordeño: todo menos la finca. */
export interface DatosDeCorreccionDeOrdeno extends DestinosDeLeche {
  fecha: string;
  especie: Especie;
  turno: TurnoDeOrdeno;
  hembrasOrdenadas: number | null;
  litrosTotales: string;
  observaciones: string | null;
  entregas: DatosDeEntrega[];
}

/** Lo que se manda al registrar: la finca y una clave que hace seguro el reintento con mala señal. */
export interface DatosDeOrdeno extends DatosDeCorreccionDeOrdeno {
  localidadId: string;
  claveDeCaptura: string;
}

/** El ordeño guardado y los avisos que no lo bloquean (consumo gravado, hembras en retiro). */
export interface OrdenoConAvisos {
  ordeno: Ordeno;
  avisos: string[];
  repetido?: boolean;
}

export interface FiltrosDeOrdenos {
  localidadId?: string;
  especie?: Especie;
  desde?: string;
  hasta?: string;
}

const RUTA = '/ganaderia/ordenos';

export class ApiOrdenos {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDeOrdenos = {}) {
    return this.http.obtener<Ordeno[]>(RUTA, { ...filtros });
  }

  registrar(datos: DatosDeOrdeno) {
    return this.http.crear<OrdenoConAvisos>(RUTA, datos);
  }

  corregir(id: string, datos: DatosDeCorreccionDeOrdeno) {
    return this.http.reemplazar<OrdenoConAvisos>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiOrdenos = new ApiOrdenos(clienteHttp);
