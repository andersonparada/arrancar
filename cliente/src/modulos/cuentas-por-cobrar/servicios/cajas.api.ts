import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Caja tal como la manda el servidor. */
export interface Caja {
  id: string;
  nombre: string;
  /** `directa` es la caja de sistema para vender sin turno: la ven todos y no se toca. */
  clase: 'con_turno' | 'directa';
  localidadId: string | null;
  /** Solo para mostrar: viene de la localidad que el usuario ve. */
  localidadNombre: string | null;
  bodegaId: string | null;
  /** Solo para mostrar: viene de la bodega que el usuario ve. */
  bodegaNombre: string | null;
  activa: boolean;
}

export type DatosCaja = Pick<Caja, 'nombre' | 'localidadId' | 'bodegaId' | 'activa'>;

const RUTA = '/cuentas-por-cobrar/cajas';

export class ApiCajas {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Caja[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<Caja>(`${RUTA}/${id}`);
  }

  crear(datos: DatosCaja) {
    return this.http.crear<Caja>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosCaja) {
    return this.http.reemplazar<Caja>(`${RUTA}/${id}`, datos);
  }

  /** Falla con 409 si la caja ya se usó; en ese caso se inactiva. */
  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiCajas = new ApiCajas(clienteHttp);
