import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** El peso de un grupo de cabezas de un lote. */
export interface PesajeDeLote {
  id: string;
  loteId: string;
  fecha: string;
  cabezasPesadas: number;
  pesoTotalKg: string;
  pesoPromedioKg: number;
  observaciones: string | null;
  /** Solo al guardar: lo que conviene revisar de las cabezas pesadas. */
  aviso?: string;
}

export interface PesajeDeLoteConGanancia extends PesajeDeLote {
  gananciaDiariaKg: number | null;
}

/** «A este ritmo llega a la meta en `dias`, el `fecha`.» */
export interface ProyeccionALaMeta {
  dias: number;
  fecha: string;
}

/** Los pesajes de un lote con su avance contra las metas del plan de levante. */
export interface HistorialDePesosDeLote {
  pesajes: PesajeDeLoteConGanancia[];
  gananciaRecienteKg: number | null;
  pesoMetaKg: string | null;
  gdpMetaKg: string | null;
  proyeccion: ProyeccionALaMeta | null;
}

export interface DatosDePesajeDeLote {
  fecha: string;
  cabezasPesadas: number;
  pesoTotalKg: string;
  observaciones: string | null;
}

export class ApiPesajesDeLote {
  constructor(private readonly http: ClienteHttp) {}

  historial(loteId: string) {
    return this.http.obtener<HistorialDePesosDeLote>(`/ganaderia/lotes/${loteId}/pesajes`);
  }

  registrar(loteId: string, datos: DatosDePesajeDeLote) {
    return this.http.crear<PesajeDeLote>(`/ganaderia/lotes/${loteId}/pesajes`, datos);
  }

  actualizar(id: string, datos: DatosDePesajeDeLote) {
    return this.http.reemplazar<PesajeDeLote>(`/ganaderia/pesajes-de-lote/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`/ganaderia/pesajes-de-lote/${id}`);
  }
}

export const apiPesajesDeLote = new ApiPesajesDeLote(clienteHttp);
