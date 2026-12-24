import { clienteHttp, type ClienteHttp } from './cliente-http';

export interface CuentaPlataforma {
  id: string;
  nombre: string;
  activa: boolean;
  totalEmpresas: number;
  creadoEn: string;
}

export interface EstadoModulo {
  clave: string;
  nombre: string;
  descripcion: string;
  esencial: boolean;
  dependeDe: string[];
  avisoAlDesactivar: string | null;
  activo: boolean;
}

export interface AltaCuenta {
  nombreCuenta: string;
  empresa: { nombre: string; nit?: string };
  propietario: {
    nombres: string;
    apellidos: string;
    usuario?: string;
    correo: string | null;
    contrasena?: string;
  };
  modulos: string[];
  /** Sin valor, el servidor pide la respuesta. */
  propietarioEsElDueno?: boolean | undefined;
  motivoDeDueno?: string | undefined;
}

export interface ResultadoAltaCuenta {
  propietario: { id: string; usuario: string; existente: boolean };
}

/** Los filtros de la bitácora; sin ninguno, todas las entradas. */
export type TipoDeEntradaBitacora = 'entradas' | 'escrituras' | 'rechazos' | 'otras';

export interface EntradaBitacora {
  id: string;
  accion: string;
  /** Lo que se anotó; en las escrituras de soporte, método, ruta, permisos, ids y estado. */
  detalle: unknown;
  direccionIp: string | null;
  creadoEn: string;
  usuarioNombre: string;
  empresaNombre: string | null;
}

/** Una clave de configuración que la cuenta necesita para operar; solo si ya tiene valor, nunca el valor. */
export interface RequeridaDeAlta {
  clave: string;
  descripcion: string;
  definida: boolean;
}

/** Lo que soporte debe dejar listo al dar de alta una cuenta (solo sí o no). */
export interface EstadoDeAlta {
  modulos: { clave: string; nombre: string; activo: boolean }[];
  empresas: { empresaId: string; requeridas: RequeridaDeAlta[] }[];
  contacto: { propio: boolean; general: boolean };
  instalacion: { clave: string; descripcion: string; tipo: 'pendiente' | 'informativo'; lista: boolean }[];
}

/** Panel de soporte: cuentas suscriptoras, sus módulos y la bitácora. */
export class ApiPlataforma {
  constructor(private readonly http: ClienteHttp) {}

  listarCuentas() {
    return this.http.obtener<CuentaPlataforma[]>('/plataforma/cuentas');
  }

  crearCuenta(datos: AltaCuenta) {
    return this.http.crear<ResultadoAltaCuenta>('/plataforma/cuentas', datos);
  }

  actualizarCuenta(id: string, datos: { nombre?: string; activa?: boolean }) {
    return this.http.modificar<void>(`/plataforma/cuentas/${id}`, datos);
  }

  catalogoModulos() {
    return this.http.obtener<EstadoModulo[]>('/plataforma/modulos');
  }

  modulosDeCuenta(id: string) {
    return this.http.obtener<EstadoModulo[]>(`/plataforma/cuentas/${id}/modulos`);
  }

  activarModulo(id: string, clave: string) {
    return this.http.reemplazar<EstadoModulo[]>(`/plataforma/cuentas/${id}/modulos/${clave}`);
  }

  desactivarModulo(id: string, clave: string) {
    return this.http.eliminar<EstadoModulo[]>(`/plataforma/cuentas/${id}/modulos/${clave}`);
  }

  estadoDeAlta(id: string) {
    return this.http.obtener<EstadoDeAlta>(`/plataforma/cuentas/${id}/estado-de-alta`);
  }

  bitacora(tipo?: TipoDeEntradaBitacora) {
    const consulta = tipo ? `?tipo=${tipo}` : '';
    return this.http.obtener<EntradaBitacora[]>(`/plataforma/bitacora${consulta}`);
  }
}

export const apiPlataforma = new ApiPlataforma(clienteHttp);
