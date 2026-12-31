import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

export interface Enlace {
  id: string;
  rol: string;
  /** El id del registro del otro módulo; nulo = rige para todo el rol. */
  llave: string | null;
  llaveNombre: string | null;
  cuentaId: string;
  cuentaCodigo: string;
  cuentaNombre: string;
  /** Algo que revisar de la cuenta elegida; lo dice el servidor. */
  aviso?: string | null;
}

/** Las cuentas que admite una llave de un rol, cuando no son las mismas para todas. */
export interface CuentasDeLlave {
  /** `null` = cualquier rubro. */
  soloRubros: string[] | null;
  sinIngresos: boolean;
  /** Solo cuentas de ingresos (de resultados y acreedoras). */
  soloIngresos?: boolean;
  /** Qué pasa sin enlace propio («Sin cuenta propia, …»); sin esto, usa la general o queda con error. */
  siFalta?: string;
}

/** Un rol de sistema de los módulos activos, con lo que ya está enlazado. */
export interface RolDeEnlace {
  rol: string;
  nombre: string;
  modulos: string[];
  /** El encabezado bajo el que se muestra; `guardados` = ya no lo pide ningún módulo activo. */
  grupo: { clave: string; nombre: string };
  /** Lo usa casi cualquier empresa con el módulo; si no, solo según su operación. Solo orienta. */
  haceFalta: boolean;
  /** Completa la frase «Se usa cuando…». */
  seUsaCuando: string;
  admiteLlave: boolean;
  nombreDeLlave: string | null;
  esDeAuxiliar: boolean;
  /** Sin enlace el hecho se contabiliza igual con otra regla: no cuenta como faltante. */
  opcional: boolean;
  /** Solo en los opcionales: qué pasa sin enlace (el servidor lo dice). */
  siFalta?: string | null;
  /** La llave del hecho puede venir vacía: la cuenta general es obligatoria aunque cada registro tenga la suya. */
  generalObligatoria: boolean;
  /** Solo aplica a ciertas empresas: no cuenta como faltante; se exige al llegar el primer hecho. */
  segunOperacion: boolean;
  /** Los únicos rubros de cuenta que admite; `null` = cualquiera. */
  soloRubros: string[] | null;
  soloIngresos: boolean;
  sinIngresos: boolean;
  /** Con `sinIngresos`: la naturaleza acreedora solo cuenta si la cuenta no tiene rubro. */
  ingresosPorRubro?: boolean;
  /** No admite cuenta general: cada enlace lleva su llave. */
  llaveObligatoria: boolean;
  cuentasPorLlave: Record<string, CuentasDeLlave> | null;
  enlaces: Enlace[];
}

/** Un enlace de fábrica que la empresa todavía no tiene. */
export interface PropuestaDeEnlace {
  rol: string;
  llave: string;
  llaveNombre: string;
  cuentaId: string;
  cuentaCodigo: string;
  cuentaNombre: string;
  /** Lo que conviene saber antes de aceptarlo. */
  advertencia: string | null;
}

/** Un registro de otro módulo con el que se puede enlazar un rol. */
export interface LlaveDeEnlace {
  llave: string;
  nombre: string;
  activo: boolean;
}

export class ApiEnlaces {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar los enlaces en Excel. */
  get intercambio() {
    return intercambioDe(this.http, '/contabilidad/enlaces');
  }

  listar() {
    return this.http.obtener<RolDeEnlace[]>('/contabilidad/enlaces');
  }

  propuestas() {
    return this.http.obtener<PropuestaDeEnlace[]>('/contabilidad/enlaces/propuestas');
  }

  llaves(rol: string) {
    return this.http.obtener<LlaveDeEnlace[]>(`/contabilidad/enlaces/llaves/${rol}`);
  }

  guardar(rol: string, datos: { llave: string | null; cuentaId: string }) {
    return this.http.reemplazar<Enlace>(`/contabilidad/enlaces/${rol}`, datos);
  }

  quitar(enlaceId: string) {
    return this.http.eliminar(`/contabilidad/enlaces/${enlaceId}`);
  }
}

export const apiEnlaces = new ApiEnlaces(clienteHttp);
