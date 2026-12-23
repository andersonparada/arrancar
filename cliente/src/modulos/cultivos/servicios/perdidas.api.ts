import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type CausaDePerdida =
  'sequia' | 'exceso_de_lluvia' | 'granizo' | 'helada' | 'plaga' | 'enfermedad' | 'incendio' | 'robo' | 'otra';

export type SoporteDePerdida = 'acta_notarial' | 'acta_de_la_sat' | 'denuncia' | 'informe_tecnico' | 'ninguno';

/** Una recomendación del servidor que no impide guardar la pérdida. */
export interface AvisoDePerdida {
  codigo: 'perdida_sin_acta' | 'soporte_de_ejercicio_anterior';
  mensaje: string;
}

/** La superficie afectada de una parcela del ciclo, en m² con dos decimales. */
export interface ParcelaAfectada {
  parcelaId: string;
  parcelaCodigo: string;
  superficieM2: string;
}

/** Una pérdida tal como la manda el servidor; el monto es nulo para quien no tiene `costos.ver`. */
export interface Perdida {
  id: string;
  anio: number;
  numero: number;
  cicloId: string;
  cicloCodigo: string;
  localidadId: string;
  fecha: string;
  causa: CausaDePerdida;
  detalle: string | null;
  superficieAfectadaM2: string;
  porcentaje: string | null;
  monto: string | null;
  soporte: SoporteDePerdida;
  referenciaDelSoporte: string | null;
  estado: 'vigente' | 'anulada';
  motivoDeAnulacion: string | null;
  /** Tiene escaneada el acta u otro documento del soporte. */
  tieneActa: boolean;
  parcelas: ParcelaAfectada[];
  avisos: AvisoDePerdida[];
}

/** Lo que se manda para registrar una pérdida: el porcentaje o el monto, uno solo. */
export interface DatosDePerdida {
  cicloId: string;
  fecha: string;
  causa: CausaDePerdida;
  detalle: string | null;
  parcelas: Array<{ parcelaId: string; superficieM2: string }>;
  porcentaje: string | null;
  monto: string | null;
  soporte: SoporteDePerdida;
  referenciaDelSoporte: string | null;
}

/** Lo que documenta el archivo que se sube; lo que no viaja se queda como estaba. */
export interface DeclaracionDeActa {
  soporte?: Exclude<SoporteDePerdida, 'ninguno'>;
  referencia?: string;
}

/** Los filtros de la lista; solo viaja lo que tiene valor. */
export interface FiltrosDePerdidas {
  cicloId?: string | null;
  localidadId?: string | null;
  desde?: string | null;
  hasta?: string | null;
}

const RUTA = '/cultivos/perdidas';

function consultaDe(filtros: FiltrosDePerdidas): Record<string, string> {
  const consulta: Record<string, string> = { incluirAnuladas: 'true' };
  for (const [clave, valor] of Object.entries(filtros)) if (valor) consulta[clave] = valor;
  return consulta;
}

export class ApiPerdidas {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDePerdidas = {}) {
    return this.http.obtener<Perdida[]>(RUTA, consultaDe(filtros));
  }

  registrar(datos: DatosDePerdida) {
    return this.http.crear<Perdida>(RUTA, datos);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<Perdida>(`${RUTA}/${id}/anular`, { motivo });
  }

  /** El primer documento (PDF o foto) de una pérdida, sin cambiar lo que ya se contabilizó (`perdidas.crear`). */
  adjuntarPrimeraActa(id: string, archivo: File, declaracion: DeclaracionDeActa = {}) {
    return this.http.subir<Perdida>(`${RUTA}/${id}/acta`, archivo, { ...declaracion });
  }

  /** Declara el acta después o reemplaza el documento; el anterior se conserva (`perdidas.anular`). */
  subirActa(id: string, archivo: File, declaracion: DeclaracionDeActa = {}) {
    return this.http.subir<Perdida>(`${RUTA}/${id}/acta-posterior`, archivo, { ...declaracion });
  }

  /** Desde donde se abre el acta en otra pestaña. */
  direccionDelActa(id: string): string {
    return `/api${RUTA}/${id}/acta`;
  }
}

export const apiPerdidas = new ApiPerdidas(clienteHttp);
