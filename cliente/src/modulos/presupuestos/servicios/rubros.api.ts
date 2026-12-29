import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

export type MedidaDeRubro = 'ingreso' | 'gasto' | 'compra' | 'inversion' | 'solo_dinero';

export interface CuentaDeOrigen {
  id: string;
  codigo: string;
  nombre: string;
}

export interface ConceptoDeOrigen {
  id: string;
  nombre: string;
}

export interface Origenes {
  cuentas: CuentaDeOrigen[];
  conceptos: ConceptoDeOrigen[];
}

export interface OrigenesDeRubro extends Origenes {
  /** Qué listas admite el rubro, según lo que mide y los módulos encendidos. */
  admite: { cuentas: boolean; conceptos: boolean };
}

/** Una lista que no se manda se conserva como está. */
export interface SolicitudDeOrigenes {
  cuentaIds?: string[];
  conceptoIds?: string[];
  motivo: string | null;
}

/** Rubro tal como lo manda el servidor. */
export interface Rubro {
  id: string;
  nombre: string;
  grupo: string | null;
  orden: number;
  mide: MedidaDeRubro;
  mueveDinero: boolean;
  pagaIva: boolean;
  activo: boolean;
  /** Solo en «solo dinero». */
  sentido: 'entra' | 'sale' | null;
  esDePlanilla: boolean;
}

/** El motivo solo va al cambiar «mueve dinero» o «paga IVA»; el servidor dice cuándo es obligatorio. */
export type DatosRubro = Omit<Rubro, 'id' | 'sentido' | 'esDePlanilla'> &
  Partial<Pick<Rubro, 'sentido' | 'esDePlanilla'>> & { motivo?: string | null };

const RUTA = '/presupuestos/rubros';

export class ApiRubros {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Rubro[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<Rubro>(`${RUTA}/${id}`);
  }

  crear(datos: DatosRubro) {
    return this.http.crear<Rubro>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosRubro) {
    return this.http.reemplazar<Rubro>(`${RUTA}/${id}`, datos);
  }

  origenesDisponibles() {
    return this.http.obtener<Origenes>(`${RUTA}/origenes-disponibles`);
  }

  origenes(id: string) {
    return this.http.obtener<OrigenesDeRubro>(`${RUTA}/${id}/origenes`);
  }

  guardarOrigenes(id: string, datos: SolicitudDeOrigenes) {
    return this.http.reemplazar<Origenes>(`${RUTA}/${id}/origenes`, datos);
  }
}

export const apiRubros = new ApiRubros(clienteHttp);
