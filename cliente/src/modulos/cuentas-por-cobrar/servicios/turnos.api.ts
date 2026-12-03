import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Turno de una caja tal como lo manda el servidor; el dinero viaja como texto. */
export interface Turno {
  id: string;
  cajaId: string;
  cajaNombre: string;
  numero: number;
  anioDeNumero: number;
  responsableId: string;
  /** Nombre de usuario de quien responde por el arqueo. */
  responsable: string;
  abiertoEn: string;
  cerradoEn: string | null;
  fechaDeOperacion: string;
  fondoInicial: string;
  estado: 'abierto' | 'cerrado';
}

export interface DatosDeApertura {
  cajaId: string;
  fondoInicial: string;
}

export interface FiltroDeTurnos {
  cajaId: string | null;
  estado: 'abierto' | 'cerrado' | null;
}

const RUTA = '/cuentas-por-cobrar/turnos';

export class ApiTurnos {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtro: FiltroDeTurnos) {
    const consulta = new URLSearchParams();
    if (filtro.cajaId) consulta.set('cajaId', filtro.cajaId);
    if (filtro.estado) consulta.set('estado', filtro.estado);
    const texto = consulta.toString();
    return this.http.obtener<Turno[]>(texto ? `${RUTA}?${texto}` : RUTA);
  }

  /** Responde quien abre; abrir a nombre de otra persona llega con la aceptación del responsable (VCJ-3b). */
  abrir(datos: DatosDeApertura) {
    return this.http.crear<Turno>(RUTA, datos);
  }
}

export const apiTurnos = new ApiTurnos(clienteHttp);
