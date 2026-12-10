import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Un activo en la boleta; si es componente, de cuál activo principal. */
export interface RenglonDeBoleta {
  activoId: string;
  codigo: string;
  descripcion: string;
  marca: string | null;
  modelo: string | null;
  numeroDeSerie: string | null;
  placa: string | null;
  cantidad: number;
  componenteDe: string | null;
}

/** El escaneo firmado de la boleta (PDF o foto), tal como lo describe el servidor. */
export interface BoletaFirmada {
  tipoMime: string;
  tamanoBytes: number;
  paginas: number | null;
  sha256: string;
  nombreOriginal: string | null;
  subidoEn: string;
  subidoPorNombre: string | null;
}

/** La boleta de traslado (la responsiva): los activos que se trasladaron juntos, con su destino. */
export interface Boleta {
  grupoId: string;
  numero: number;
  anioDeNumero: number;
  /** El nombre que la empresa le da a la responsiva. */
  titulo: string;
  fecha: string;
  localidadNombre: string | null;
  departamentoNombre: string | null;
  responsable: string | null;
  recibidoPor: string;
  motivo: string;
  aBodega: boolean;
  estado: 'vigente' | 'anulado';
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  /** El escaneo firmado, si ya se subió. */
  firmada: BoletaFirmada | null;
  renglones: RenglonDeBoleta[];
}

/** Lo que se manda para trasladar uno o varios activos con una sola boleta. */
export interface DatosDeTraslado {
  fecha: string;
  localidadId: string | null;
  departamentoId: string | null;
  responsable: string | null;
  recibidoPor: string;
  motivo: string;
  aBodega: boolean;
  marcarOcioso: boolean;
  /** Solo si el inventario cerrado propuso este traslado. */
  inventarioId?: string;
  /** `cantidad` solo si se traslada una parte del grupo: el servidor lo divide. */
  renglones: { activoId: string; cantidad?: number }[];
}

export class ApiTraslados {
  constructor(private readonly http: ClienteHttp) {}

  trasladar(datos: DatosDeTraslado) {
    return this.http.crear<Boleta>('/activos-fijos/traslados', datos);
  }

  anular(grupoId: string, motivo: string) {
    return this.http.crear<Boleta>(`/activos-fijos/traslados/${grupoId}/anular`, { motivo });
  }

  boleta(grupoId: string) {
    return this.http.obtener<Boleta>(`/activos-fijos/traslados/${grupoId}/boleta`);
  }

  /** Sube o reemplaza el escaneo firmado de la boleta. */
  subirFirmada(grupoId: string, archivo: File) {
    return this.http.subir<BoletaFirmada>(`/activos-fijos/traslados/${grupoId}/firmada`, archivo);
  }

  /** La dirección desde la que se abre el escaneo en otra pestaña (la sesión viaja en la cookie). */
  direccionDeFirmada(grupoId: string): string {
    return `/api/activos-fijos/traslados/${grupoId}/firmada`;
  }
}

export const apiTraslados = new ApiTraslados(clienteHttp);
