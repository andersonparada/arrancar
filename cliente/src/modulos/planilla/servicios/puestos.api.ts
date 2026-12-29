import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type { FormaDeCalculo } from './conceptos.api';
import type { ActividadDeSalarioMinimo } from './datos-patronales.api';

export type TipoDePago = 'sueldo' | 'jornal' | 'destajo' | 'mixto' | 'comision';
export type Periodicidad = 'mensual' | 'quincenal' | 'catorcenal' | 'semanal';
export type UnidadDelSalario = 'mes' | 'quincena' | 'semana' | 'dia' | 'hora';
export type Jornada = 'diurna' | 'mixta' | 'nocturna' | 'parcial';
export type DestinoDelCosto = 'administracion' | 'ventas' | 'produccion';
export type ClaseDeTrabajo = 'manual' | 'intelectual' | 'domestico';
export type NaturalezaDeLaLabor = 'permanente' | 'temporal';

/** Un concepto por omisión del puesto; sin `montos.ver`, `valor` y `cantidad` llegan en `null`. */
export interface ConceptoDePuesto {
  conceptoId: string;
  valor: string | null;
  cantidad: string | null;
}

/** El concepto con su nombre, tal como lo manda el servidor. */
export interface ConceptoDePuestoConNombre extends ConceptoDePuesto {
  codigo: string;
  nombre: string;
  formaDeCalculo: FormaDeCalculo;
}

/** Lo que el motor agrega solo a quien ocupa el puesto: se muestra de lectura. */
export interface ConceptoDeSistemaDelPuesto {
  claveDeSistema: string;
  nombre: string;
}

/** Lo que se escribe de un puesto. */
export interface DatosDePuesto {
  nombre: string;
  descripcion: string | null;
  departamentoId: string | null;
  actividad: ActividadDeSalarioMinimo;
  tipoDePago: TipoDePago;
  periodicidad: Periodicidad;
  salarioBase: string | null;
  unidadDelSalario: UnidadDelSalario | null;
  jornada: Jornada;
  horasSemanales: string | null;
  destinoDelCosto: DestinoDelCosto;
  claseDeTrabajo: ClaseDeTrabajo;
  naturalezaDeLaLabor: NaturalezaDeLaLabor;
  conceptos: ConceptoDePuesto[];
}

/** Algo que conviene saber de un puesto sin que impida guardarlo. */
export interface AvisoDePuesto {
  codigo: string;
  mensaje: string;
}

/** Puesto tal como lo manda el servidor. */
export interface Puesto extends Omit<DatosDePuesto, 'conceptos'> {
  id: string;
  activo: boolean;
  departamentoNombre: string | null;
  conceptos: ConceptoDePuestoConNombre[];
  conceptosDeSistema: ConceptoDeSistemaDelPuesto[];
  /** Al crear, editar, inactivar, reactivar y en la ficha. */
  avisos?: AvisoDePuesto[];
}

/** Lo que propone el sistema al elegir el tipo de pago de un puesto nuevo. */
export interface PropuestaDePuesto {
  claseDeTrabajo: ClaseDeTrabajo | null;
  conceptos: ConceptoDePuestoConNombre[];
  conceptosDeSistema: ConceptoDeSistemaDelPuesto[];
}

/** Quien ocupa el puesto hoy: su condición vigente (los montos van en `null` sin `montos.ver`). */
export interface OcupanteDelPuesto {
  trabajadorId: string;
  trabajadorNombre: string;
  trabajadorCodigo: string;
  condicion: {
    id: string;
    vigenteDesde: string;
    ajustada: boolean;
    salarioBase: string | null;
    unidadDelSalario: UnidadDelSalario | null;
  };
}

/** Lo que se pide al aplicar el puesto a condiciones vigentes. */
export interface DatosDeAplicacion {
  vigenteDesde: string;
  condicionIds: string[];
  llevarJornada: boolean;
  llevarActividad: boolean;
  claveDeIdempotencia: string;
}

/** Lo que quedó al aplicar: cuántas condiciones nuevas se crearon. */
export interface ResultadoDeAplicacion {
  aplicadas: number;
  condicionesNuevas: string[];
}

/** Un departamento de la empresa para elegirlo en el puesto. */
export interface DepartamentoParaPuesto {
  id: string;
  nombre: string;
  activo: boolean;
}

const RUTA = '/planilla/puestos';

export class ApiPuestos {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Puesto[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<Puesto>(`${RUTA}/${id}`);
  }

  proponer(tipoDePago: TipoDePago) {
    return this.http.obtener<PropuestaDePuesto>(`${RUTA}/propuesta?tipoDePago=${tipoDePago}`);
  }

  crear(datos: DatosDePuesto) {
    return this.http.crear<Puesto>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosDePuesto) {
    return this.http.reemplazar<Puesto>(`${RUTA}/${id}`, datos);
  }

  inactivar(id: string) {
    return this.http.crear<Puesto>(`${RUTA}/${id}/inactivar`, {});
  }

  reactivar(id: string) {
    return this.http.crear<Puesto>(`${RUTA}/${id}/reactivar`, {});
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }

  /** Los departamentos de la empresa (exige `empresas.departamentos.ver`). */
  departamentos() {
    return this.http.obtener<DepartamentoParaPuesto[]>('/empresas/departamentos');
  }

  /** Las condiciones vigentes que usan el puesto y que el usuario ve (pide `planilla.puestos.aplicar`). */
  ocupantes(id: string) {
    return this.http.obtener<OcupanteDelPuesto[]>(`${RUTA}/${id}/condiciones-vigentes`);
  }

  /** Lleva lo que hoy dice el puesto a las condiciones elegidas, todo o nada (pide `puestos.aplicar` y `montos.ver`). */
  aplicar(id: string, datos: DatosDeAplicacion) {
    return this.http.crear<ResultadoDeAplicacion>(`${RUTA}/${id}/aplicar`, datos);
  }
}

export const apiPuestos = new ApiPuestos(clienteHttp);
