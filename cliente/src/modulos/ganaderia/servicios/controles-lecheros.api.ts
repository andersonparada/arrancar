import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { DestinoDeControl } from './leche.api';

/** El control de la leche de una hembra en un día. */
export interface ControlLechero {
  id: string;
  hembraId: string;
  arete: string | null;
  fecha: string;
  litros: string;
  destino: DestinoDeControl;
  /** Lo marca el servidor cuando alguien con permiso aceptó vender leche en retiro. */
  retiroForzado: boolean;
  jornadaId: string | null;
}

/** Quien vende leche en retiro dice por qué (10 a 300 letras). */
export interface ForzadoDeRetiro {
  motivo: string;
}

export interface DatosDeCorreccionDeControl {
  fecha: string;
  litros: string;
  destino: DestinoDeControl;
  forzarRetiro: ForzadoDeRetiro | null;
}

export interface DatosDeControl extends DatosDeCorreccionDeControl {
  hembraId: string;
  jornadaId: string | null;
  claveDeCaptura: string;
}

const RUTA = '/ganaderia/controles-lecheros';

export class ApiControlesLecheros {
  constructor(private readonly http: ClienteHttp) {}

  listarDeLaHembra(hembraId: string) {
    return this.http.obtener<ControlLechero[]>(RUTA, { hembraId });
  }

  registrar(datos: DatosDeControl) {
    return this.http.crear<{ control: ControlLechero; repetido: boolean }>(RUTA, datos);
  }

  corregir(id: string, datos: DatosDeCorreccionDeControl) {
    return this.http.reemplazar<ControlLechero>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiControlesLecheros = new ApiControlesLecheros(clienteHttp);
