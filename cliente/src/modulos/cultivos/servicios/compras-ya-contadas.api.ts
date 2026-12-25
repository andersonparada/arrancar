import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Una parte de una compra marcada como ya contada en el saldo inicial de una siembra. */
export interface CompraYaContada {
  id: string;
  cicloId: string;
  cicloCodigo: string;
  /** Nulos si quien mira no puede ver el Libro de compras. */
  documento: string | null;
  proveedorNombre: string | null;
  fechaDelOrigen: string;
  monto: string;
  estado: 'vigente' | 'anulada';
  registradoEn: string;
  registradoPorNombre: string | null;
  motivoDeAnulacion: string | null;
  avisos: { codigo: 'ya_contado_pasa_del_saldo_inicial' | 'ya_contado_sin_partida'; mensaje: string }[];
}

/** Una siembra con «Ya gastado» donde se puede marcar. */
export interface CicloConSaldo {
  cicloId: string;
  codigo: string;
  nombre: string;
  fechaDeCorte: string;
  saldo: string;
  yaMarcado: string;
  renglones: { rubroNombre: string; monto: string }[];
}

export interface OpcionesDeYaContado {
  porAsignar: string;
  conIva: boolean;
  alPasarDelSaldo: 'avisar' | 'bloquear';
  impedimento: string | null;
  cargaCerrada: boolean;
  fechaDeEfecto: string;
  primerDiaAbierto: string | null;
  ciclos: CicloConSaldo[];
}

export interface DatosDeYaContado {
  lineaId: string;
  cicloId: string;
  monto: string;
  confirmarMayorQueElSaldo: boolean;
}

export interface FiltrosDeContadas {
  cicloId?: string | null;
  localidadId?: string | null;
}

const RUTA = '/cultivos/compras-ya-contadas';

export class ApiComprasYaContadas {
  constructor(private readonly http: ClienteHttp) {}

  /** Con las deshechas, para que el historial quede completo. */
  listar({ cicloId, localidadId }: FiltrosDeContadas = {}) {
    const consulta: Record<string, string> = { incluirAnuladas: 'true' };
    if (cicloId) consulta.cicloId = cicloId;
    if (localidadId) consulta.localidadId = localidadId;
    return this.http.obtener<CompraYaContada[]>(RUTA, consulta);
  }

  opciones(lineaId: string) {
    return this.http.obtener<OpcionesDeYaContado>(`${RUTA}/opciones/${lineaId}`);
  }

  marcar(datos: DatosDeYaContado) {
    return this.http.crear<CompraYaContada>(RUTA, datos);
  }

  deshacer(id: string, motivo: string) {
    return this.http.crear<CompraYaContada>(`${RUTA}/${id}/anular`, { motivo });
  }
}

export const apiComprasYaContadas = new ApiComprasYaContadas(clienteHttp);
