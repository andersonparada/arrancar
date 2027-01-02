import { clienteHttp, type ClienteHttp } from './cliente-http';

export interface AvisoDeLaCuenta {
  id: string;
  suceso: 'fin_del_alta' | 'recuperacion';
  /** A quién se le cambió la contraseña. */
  sobre: string;
  motivo: string | null;
  ocurridoEn: string;
  altaTerminadaEn: string | null;
  recuperacionAnteriorEn: string | null;
  /** Ya marcado: sigue a la vista, reducido, mientras dure su plazo. */
  entendidoEn: string | null;
}

export interface PersonasDeLaCuenta {
  propietarioDelAlta: string | null;
  conAccesoTotal: string[];
  duenos: { empresa: string; nombre: string }[];
}

export interface AvisosPendientes {
  avisos: AvisoDeLaCuenta[];
  personas: PersonasDeLaCuenta | null;
  /** Hay en la cuenta alguien además de quien mira. */
  hayOtrosUsuarios?: boolean;
}

export class ApiAvisosDeLaCuenta {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<AvisosPendientes>('/sesion/avisos');
  }

  entender(id: string) {
    return this.http.crear<void>(`/sesion/avisos/${id}/entendido`);
  }
}

export const apiAvisosDeLaCuenta = new ApiAvisosDeLaCuenta(clienteHttp);
