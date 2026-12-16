import { clienteHttp, type ClienteHttp } from './cliente-http';

export type NivelConfiguracion = 'instalacion' | 'cuenta' | 'empresa';
export type NivelEditable = Exclude<NivelConfiguracion, 'instalacion'>;

export interface VariableConfiguracion {
  clave: string;
  descripcion: string;
  niveles: NivelConfiguracion[];
  predeterminado: unknown;
  valores: Partial<Record<NivelConfiguracion, unknown>>;
  efectivo: unknown;
  origen: NivelConfiguracion | 'predeterminado';
  /** Cambiarla exige un motivo, que queda en la auditoría. */
  auditada: boolean;
}

export class ApiConfiguracion {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<VariableConfiguracion[]>('/configuracion');
  }

  establecer(clave: string, nivel: NivelEditable, cambio: { valor: unknown; motivo?: string }) {
    return this.http.reemplazar<void>(`/configuracion/${encodeURIComponent(clave)}`, { nivel, ...cambio });
  }

  restablecer(clave: string, nivel: NivelEditable, motivo?: string) {
    const consulta = motivo ? `&motivo=${encodeURIComponent(motivo)}` : '';
    return this.http.eliminar(`/configuracion/${encodeURIComponent(clave)}?nivel=${nivel}${consulta}`);
  }
}

export const apiConfiguracion = new ApiConfiguracion(clienteHttp);
