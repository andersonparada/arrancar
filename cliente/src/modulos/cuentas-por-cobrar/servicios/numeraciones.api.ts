import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

export type DocumentoNumerado = 'venta' | 'recibo_de_pago' | 'recibo_de_cobro';

/**
 * Numeración de control tal como la manda el servidor. El próximo número y su vista previa solo vienen si la numeración
 * es general o de una caja a la que quien pregunta tiene acceso; si no, `null`.
 */
export interface Numeracion {
  id: string;
  nombre: string;
  documento: DocumentoNumerado;
  formaId: string | null;
  formaNombre: string | null;
  cajaId: string | null;
  cajaNombre: string | null;
  prefijo: string;
  activa: boolean;
  proximoNumero: number | null;
  /** Así se imprimirá el próximo, por ejemplo `CV-000124`. */
  vistaPrevia: string | null;
}

export interface DatosNumeracionNueva {
  nombre: string;
  documento: DocumentoNumerado;
  formaId: string | null;
  cajaId: string | null;
  prefijo: string;
}

/** Con documentos emitidos solo cambian el nombre y si está activa; sin ellos, todo esto. */
export interface DatosCambioDeNumeracion {
  nombre: string;
  prefijo: string;
  cajaId: string | null;
  activa: boolean;
}

export interface DatosReemplazo {
  nombre: string;
  prefijo: string;
}

const RUTA = '/cuentas-por-cobrar/numeraciones';

export class ApiNumeraciones {
  constructor(private readonly http: ClienteHttp) {}

  /** Las numeraciones solo se exportan a Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Numeracion[]>(RUTA);
  }

  crear(datos: DatosNumeracionNueva) {
    return this.http.crear<Numeracion>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosCambioDeNumeracion) {
    return this.http.reemplazar<Numeracion>(`${RUTA}/${id}`, datos);
  }

  /** Inactiva la actual y crea otra con el nuevo prefijo: lo ya impreso no cambia. */
  reemplazar(id: string, datos: DatosReemplazo) {
    return this.http.crear<Numeracion>(`${RUTA}/${id}/reemplazar`, datos);
  }

  /** El número con que sigue la numeración; solo antes de su primer documento y solo hacia arriba. */
  fijarNumeroInicial(id: string, numero: number) {
    return this.http.reemplazar<Numeracion>(`${RUTA}/${id}/numero-inicial`, { numero });
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiNumeraciones = new ApiNumeraciones(clienteHttp);
