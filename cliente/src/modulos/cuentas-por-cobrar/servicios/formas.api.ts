import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

export type TituloDeComprobante = 'Comprobante de venta' | 'Nota de venta' | 'Ticket' | 'Comprobante de pedido';
export type PlantillaDeComprobante = 'ticket_58' | 'ticket_80' | 'media_carta';

/** En qué caja se ofrece la forma, y si es la que esa caja usa por omisión. */
export interface FormaEnCaja {
  cajaId: string;
  predeterminada: boolean;
}

/** Una numeración de la forma, para listarlas junto a ella. */
export interface NumeracionDeForma {
  id: string;
  nombre: string;
  prefijo: string;
  cajaId: string | null;
  activa: boolean;
}

/** Forma de venta tal como la manda el servidor; por ahora todas son de control (sin FEL). */
export interface FormaDeVenta {
  id: string;
  nombre: string;
  activa: boolean;
  clase: 'control';
  tituloDelComprobante: TituloDeComprobante;
  plantilla: PlantillaDeComprobante;
  admiteCredito: boolean;
  aplicaATodasLasCajas: boolean;
  aplicaATodosLosUsuarios: boolean;
  cajas: FormaEnCaja[];
  usuarios: string[];
  /** El prefijo de su numeración general, si la tiene activa. */
  prefijo: string | null;
  numeraciones: NumeracionDeForma[];
}

export type DatosForma = Omit<FormaDeVenta, 'id' | 'clase' | 'prefijo' | 'numeraciones'>;
/** Al crearla se escribe también el prefijo de su numeración general. */
export type DatosFormaNueva = DatosForma & { prefijo: string };

const RUTA = '/cuentas-por-cobrar/formas';

export class ApiFormas {
  constructor(private readonly http: ClienteHttp) {}

  /** Las formas solo se exportan a Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<FormaDeVenta[]>(RUTA);
  }

  crear(datos: DatosFormaNueva) {
    return this.http.crear<FormaDeVenta>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosForma) {
    return this.http.reemplazar<FormaDeVenta>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiFormas = new ApiFormas(clienteHttp);
