import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type { FichaDeParcela } from './parcelas.api';

export type ClaveDeUso =
  | 'pastoreo'
  | 'cultivo_anual'
  | 'cultivo_permanente'
  | 'plantacion_forestal'
  | 'bosque'
  | 'conservacion'
  | 'infraestructura'
  | 'cedida_a_terceros'
  | 'sin_uso'
  | 'otro';

/** Período de uso de una parcela tal como lo manda el servidor; `hasta` nulo es el uso vigente. */
export interface UsoDeLaParcela {
  id: string;
  parcelaId: string;
  uso: ClaveDeUso;
  detalle: string | null;
  desde: string;
  hasta: string | null;
  licenciaInab: string | null;
  contratoId: string | null;
  observaciones: string | null;
  /** Avisos que no bloquean (la licencia del INAB al salir de un bosque); el servidor los redacta. */
  avisos: string[];
}

/** Lo que se manda para abrir un período de uso. */
export interface DatosDeUso {
  uso: ClaveDeUso;
  detalle: string | null;
  desde: string;
  hasta: string | null;
  licenciaInab: string | null;
  observaciones: string | null;
}

export class ApiUsos {
  constructor(private readonly http: ClienteHttp) {}

  /** Solo se importan los usos históricos (no hay exportar). */
  get intercambio() {
    return intercambioDe(this.http, '/parcelas/usos');
  }

  /** Abre un uso; si queda vigente, el servidor cierra el anterior la víspera. Devuelve la ficha ya actualizada. */
  abrir(parcelaId: string, datos: DatosDeUso) {
    return this.http.crear<FichaDeParcela>(`/parcelas/parcelas/${parcelaId}/usos`, datos);
  }

  /** Fija el último día del período (también corrige un cierre ya puesto). */
  cerrar(usoId: string, hasta: string) {
    return this.http.crear<FichaDeParcela>(`/parcelas/usos/${usoId}/cerrar`, { hasta });
  }

  /** Quita un período cargado por error. */
  eliminar(usoId: string) {
    return this.http.eliminar(`/parcelas/usos/${usoId}`);
  }
}

export const apiUsos = new ApiUsos(clienteHttp);
