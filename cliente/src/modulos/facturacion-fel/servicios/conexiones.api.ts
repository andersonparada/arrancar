import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export interface CampoDeCredencial {
  campo: string;
  etiqueta: string;
  ayuda: string;
  secreto: boolean;
}

export interface Certificador {
  clave: string;
  nombre: string;
  credenciales: CampoDeCredencial[];
  aprobadoParaOperacion: boolean;
}

export type UsoDeConexion = 'operacion' | 'pruebas';
export type EstadoDeConexion = 'borrador' | 'activa' | 'solo_consulta' | 'cerrada';

export type CausaDeDetencion = 'credencial' | 'restauracion' | 'nit' | 'a_mano';

export interface Conexion {
  id: string;
  nombre: string;
  certificador: string;
  certificadorNombre: string;
  uso: UsoDeConexion;
  esDePractica: boolean;
  estado: EstadoDeConexion;
  probadaEn: string | null;
  resultadoDeLaPrueba: string | null;
  fechaDelContrato: string | null;
  detenidaEn: string | null;
  motivoDeDetencion: CausaDeDetencion | null;
  /** El servidor dice si esta conexión admite la factura de prueba. */
  admiteFacturaDePrueba: boolean;
  /** Notas que la SAT rechazó por ella y nadie ha decidido. */
  notasSinDecidir?: number;
  /** Se vende con ella: se puede cambiar de certificador o volver al portal. */
  certificaVentas?: boolean;
  /** El servidor nunca manda el valor. */
  credenciales: { campo: string; guardada: boolean; cambiadaEn: string | null; cambiadaPor: string | null }[];
}

export interface DatosDeConexion {
  nombre: string;
  certificador: string;
  uso: UsoDeConexion;
}

export interface DatosDeCredenciales {
  contrasena: string;
  credenciales: Record<string, string>;
}

export interface SituacionDelCambio {
  formas: { nombre: string; tipoDte: string; activa: boolean }[];
  /** Facturas pedidas y sin terminar de certificar. */
  sinResolver: number;
  /** Con certificador y sin entregar: no se puede volver al portal con ellos. */
  pedidosSinEntregar: number;
  destinos: { id: string; nombre: string; noEmite: string[]; pasan: number }[];
}

const RUTA = '/facturacion-fel/conexiones';

export class ApiConexiones {
  constructor(private readonly http: ClienteHttp) {}

  certificadores() {
    return this.http.obtener<Certificador[]>('/facturacion-fel/certificadores');
  }

  listar() {
    return this.http.obtener<Conexion[]>(RUTA);
  }

  crear(datos: DatosDeConexion) {
    return this.http.crear<Conexion>(RUTA, datos);
  }

  guardarCredenciales(id: string, datos: DatosDeCredenciales) {
    return this.http.reemplazar<void>(`${RUTA}/${id}/credenciales`, datos);
  }

  probar(id: string) {
    return this.http.crear<{ correcta: boolean; mensaje: string }>(`${RUTA}/${id}/probar`, {});
  }

  enviarFacturaDePrueba(id: string, codigoDeEstablecimiento: number) {
    return this.http.crear<{ solicitudId: string }>(`${RUTA}/${id}/factura-de-prueba`, { codigoDeEstablecimiento });
  }

  reanudar(id: string, motivo: string) {
    return this.http.crear<void>(`${RUTA}/${id}/reanudar`, { motivo });
  }

  situacionDelCambio(id: string) {
    return this.http.obtener<SituacionDelCambio>(`${RUTA}/${id}/cambio`);
  }

  reemplazar(id: string, nuevaId: string) {
    return this.http.crear<void>(`${RUTA}/${id}/reemplazar`, { nuevaId });
  }

  volverAlPortal(id: string) {
    return this.http.crear<void>(`${RUTA}/${id}/volver-al-portal`, {});
  }

  cambiarEstado(id: string, accion: 'activar' | 'retirar' | 'cerrar') {
    return this.http.crear<void>(`${RUTA}/${id}/${accion}`, {});
  }
}

export const apiConexiones = new ApiConexiones(clienteHttp);
