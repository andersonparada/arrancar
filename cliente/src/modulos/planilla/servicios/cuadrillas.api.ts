import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

export type ClaseDeCuadrilla = 'propia' | 'contratista';
export type EstadoDeCuadrilla = 'abierta' | 'cerrada';
export type DocumentoDeCobro = 'factura' | 'factura_especial';

/** Lo que se escribe de una cuadrilla: las propias llevan grupo y puesto; las de contratista, lo pactado. */
export interface DatosDeCuadrilla {
  nombre: string;
  clase: ClaseDeCuadrilla;
  localidadId: string;
  grupoDePagoId: string | null;
  puestoId: string | null;
  encargadoTrabajadorId: string | null;
  conceptoDeUnidadesId: string | null;
  unidad: string | null;
  descripcionDelHecho: string | null;
  contratistaTerceroId: string | null;
  numeroPatronalDelContratista: string | null;
  contratoEscrito: boolean | null;
  mediosPropios: boolean | null;
  empresaDirigeElTrabajo: boolean | null;
  documentoDeCobro: DocumentoDeCobro | null;
  tarifaDiaria: string | null;
  tarifaPorUnidad: string | null;
  vigenteDesde: string;
  vigenteHasta: string | null;
  observaciones: string | null;
  /** Solo al cambiar una tarifa cuando ya hay jornadas: desde cuándo rige la nueva. */
  tarifaDesde?: string | null;
}

/** La cuadrilla como la manda el servidor; las tarifas llegan en `null` sin ver montos. */
export type DatoDelPlazo = 'vigenteHasta' | 'descripcionDelHecho';

export interface Cuadrilla extends Omit<DatosDeCuadrilla, 'tarifaDesde'> {
  id: string;
  estado: EstadoDeCuadrilla;
  localidadNombre: string | null;
  grupoDePagoNombre: string | null;
  puestoNombre: string | null;
  encargadoNombre: string | null;
  contratistaNombre: string | null;
  avisos: string[];
  /** Lo que falta para dar de alta al repartir (contrato de temporada). */
  faltaParaElPlazo: DatoDelPlazo[];
  motivosDeIntermediario: string[];
  jornadasSinRepartir: number;
  ultimaJornada: string | null;
}

export interface CuadrillaEditada {
  cuadrilla: Cuadrilla;
  jornadasConTarifaNueva: number;
}

const RUTA = '/planilla/cuadrillas';

export class ApiCuadrillas {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel (pide además ver montos). */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Cuadrilla[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<Cuadrilla>(`${RUTA}/${id}`);
  }

  crear(datos: DatosDeCuadrilla) {
    return this.http.crear<Cuadrilla>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosDeCuadrilla) {
    return this.http.reemplazar<CuadrillaEditada>(`${RUTA}/${id}`, datos);
  }

  cerrar(id: string, vigenteHasta: string) {
    return this.http.crear<Cuadrilla>(`${RUTA}/${id}/cerrar`, { vigenteHasta });
  }

  reabrir(id: string, vigenteHasta: string | null) {
    return this.http.crear<Cuadrilla>(`${RUTA}/${id}/reabrir`, { vigenteHasta });
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiCuadrillas = new ApiCuadrillas(clienteHttp);
