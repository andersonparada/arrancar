import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type { MedidaDeRubro } from './rubros.api';

export type EstadoDePresupuesto = 'borrador' | 'aprobado' | 'cerrado';
export type ClaseDeCambio = 'ampliacion' | 'reduccion' | 'traslado';

export interface DatosPresupuesto {
  nombre: string;
  /** Primer día del mes: `AAAA-MM-01`. */
  mesInicial: string;
  meses: number;
}

/** Presupuesto tal como lo manda el servidor. */
export interface Presupuesto extends DatosPresupuesto {
  id: string;
  estado: EstadoDePresupuesto;
  esPrincipal: boolean;
  aprobadoEn: string | null;
}

export interface DatosRenglon {
  rubroId: string;
  mes: string;
  descripcion: string | null;
  cantidad: string | null;
  costoUnitario: string | null;
  monto: string | null;
  mesesParaPagar: number;
}

export interface Renglon extends Omit<DatosRenglon, 'monto'> {
  id: string;
  rubroNombre: string;
  mide: MedidaDeRubro;
  /** El original. */
  monto: string;
  montoVigente: string;
}

export interface PresupuestoConRenglones extends Presupuesto {
  renglones: Renglon[];
}

export interface Cambio {
  id: string;
  renglonId: string;
  monto: string;
  clase: ClaseDeCambio;
  motivo: string | null;
  creadoEn: string;
}

export interface SolicitudDeCambio {
  clase: ClaseDeCambio;
  renglonId: string;
  renglonDestinoId: string | null;
  monto: string;
  motivo: string | null;
  claveDeIdempotencia: string;
}

/** Algo que no estaba en un presupuesto en uso: entra como renglón nuevo, con original en cero. */
export interface SolicitudDeNoPrevisto {
  rubroId: string;
  mes: string;
  descripcion: string | null;
  mesesParaPagar: number;
  monto: string;
  /** El renglón del que sale el dinero; `null` si es dinero adicional. */
  renglonOrigenId: string | null;
  motivo: string | null;
  claveDeIdempotencia: string;
}

export interface CopiaDePresupuesto {
  presupuesto: PresupuestoConRenglones;
  omitidos: number;
}

export interface LoteDeRenglones {
  agregar?: DatosRenglon[];
  quitar?: string[];
  /** Repetir el envío con la misma no agrega otra vez. */
  claveDeIdempotencia?: string;
}

const RUTA = '/presupuestos/presupuestos';

export class ApiPresupuestos {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<Presupuesto[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<PresupuestoConRenglones>(`${RUTA}/${id}`);
  }

  crear(datos: DatosPresupuesto) {
    return this.http.crear<Presupuesto>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosPresupuesto) {
    return this.http.reemplazar<Presupuesto>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }

  aprobar(id: string) {
    return this.http.crear<PresupuestoConRenglones>(`${RUTA}/${id}/aprobar`, {});
  }

  principal(id: string, datos: { esPrincipal: boolean; motivo: string }) {
    return this.http.reemplazar<PresupuestoConRenglones>(`${RUTA}/${id}/principal`, datos);
  }

  copiar(id: string, datos: { nombre: string; mesInicial: string }) {
    return this.http.crear<CopiaDePresupuesto>(`${RUTA}/${id}/copiar`, datos);
  }

  /** Varios renglones de una vez: entran todos o ninguno. */
  lote(id: string, lote: LoteDeRenglones) {
    return this.http.crear<PresupuestoConRenglones>(`${RUTA}/${id}/renglones/lote`, lote);
  }

  actualizarRenglon(id: string, renglonId: string, datos: DatosRenglon) {
    return this.http.reemplazar<Renglon>(`${RUTA}/${id}/renglones/${renglonId}`, datos);
  }

  cambios(id: string) {
    return this.http.obtener<Cambio[]>(`${RUTA}/${id}/cambios`);
  }

  cambiar(id: string, datos: SolicitudDeCambio) {
    return this.http.crear<PresupuestoConRenglones>(`${RUTA}/${id}/cambios`, datos);
  }

  agregarNoPrevisto(id: string, datos: SolicitudDeNoPrevisto) {
    return this.http.crear<PresupuestoConRenglones>(`${RUTA}/${id}/renglones/no-previsto`, datos);
  }

  /** Excel de los renglones de un presupuesto. */
  intercambioDeRenglones(id: string) {
    return intercambioDe(this.http, `${RUTA}/${id}/renglones`);
  }
}

export const apiPresupuestos = new ApiPresupuestos(clienteHttp);
