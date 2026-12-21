import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  AutorizacionJudicial,
  CorreccionDeProteccion,
  DatosDeProteccion,
  ProteccionDeMaternidad,
  SeccionDeProteccion,
} from './proteccion-de-maternidad.tipos';

export type * from './proteccion-de-maternidad.tipos';

/** La sección «Embarazo y lactancia» de la ficha: dato de salud, con ruta y permiso propios. */
export class ApiProteccionDeMaternidad {
  constructor(private readonly http: ClienteHttp) {}

  private ruta(trabajadorId: string): string {
    return `/planilla/trabajadores/${trabajadorId}/embarazo-y-lactancia`;
  }

  obtener(trabajadorId: string) {
    return this.http.obtener<SeccionDeProteccion>(this.ruta(trabajadorId));
  }

  registrar(trabajadorId: string, datos: DatosDeProteccion) {
    return this.http.crear<ProteccionDeMaternidad>(this.ruta(trabajadorId), datos);
  }

  corregir(trabajadorId: string, id: string, datos: CorreccionDeProteccion) {
    return this.http.reemplazar<ProteccionDeMaternidad>(`${this.ruta(trabajadorId)}/${id}`, datos);
  }

  cerrar(trabajadorId: string, id: string, fecha: string) {
    return this.http.crear<ProteccionDeMaternidad>(`${this.ruta(trabajadorId)}/${id}/cerrar`, { fecha });
  }

  autorizar(trabajadorId: string, id: string, autorizacion: AutorizacionJudicial) {
    return this.http.crear<ProteccionDeMaternidad>(`${this.ruta(trabajadorId)}/${id}/autorizar`, autorizacion);
  }

  anular(trabajadorId: string, id: string, motivo: string) {
    return this.http.crear<ProteccionDeMaternidad>(`${this.ruta(trabajadorId)}/${id}/anular`, { motivo });
  }
}

export const apiProteccionDeMaternidad = new ApiProteccionDeMaternidad(clienteHttp);
