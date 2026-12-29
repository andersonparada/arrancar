import type { ActividadDeSalarioMinimo } from '../../dominio/salario-minimo.js';
import type { LugarDeTarjeta } from '../../dominio/dias-de-cuadrilla/lugar-de-la-tarjeta.js';
import type { DestinoDeLabor } from '../../dominio/datos-de-labor.js';
import type { Jornada, TipoDePago, UnidadDelSalario } from '../../dominio/datos-de-puesto.js';
import type { AsuetoConcedido } from '../../dominio/asuetos-por-fiesta-local.js';
import type * as dia from '../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import type { FormaDelDia } from '../../dominio/dias-de-cuadrilla/persona-del-dia.js';
import type { CuadrillaParaElDia, FormaDeLaPantalla, TarjetaDeLaPantalla } from '../dto/dia-de-cuadrilla.dto.js';

export interface UbicacionDelDia {
  empresaId: string;
  localidadId: string;
  grupoDePagoId: string;
}

export interface FilaDeDia extends UbicacionDelDia {
  id: string;
  cuadrillaId: string;
  fecha: string;
  nadieTrabajo: boolean;
  sinCambiosDeAsistencia: boolean;
  /** El horario corto con que se anotó; nulo, día corriente. */
  horasDelDiaCorto: string | null;
}

interface FilaDelDetalle extends UbicacionDelDia {
  id: string;
  diaId: string;
}

export interface FilaDeAsistencia extends FilaDelDetalle {
  trabajadorId: string;
  situacion: dia.SituacionDelDia;
  parte: string;
  causaDelDiaIncompleto: dia.CausaDelDiaIncompleto | null;
  horas: string | null;
  horasExtra: string | null;
  conSueldo: boolean;
  altaEnElDia: boolean;
  /** Horas del día corto entre su jornada; nula: no se le aplicó. */
  parteDeLaJornada: string | null;
  porHoraSoloMinimo: boolean;
}

export interface FilaDeTarjeta extends FilaDelDetalle {
  formaDeLaborId: string;
  orden: number;
  cadaUnoEnLoSuyo: boolean;
  modoDeCantidad: dia.ModoDeCantidad | null;
  totalDelGrupo: string | null;
  descripcion: string;
  textoDelLugar: string | null;
  /** `cultivos` si es de una siembra; va junto con `lugar`. */
  moduloDeRubro: 'cultivos' | null;
  lugar: LugarDeTarjeta | null;
  /** Quien anotó escogió «Trabajo general» pudiendo elegir siembra: solo eso se propone como general. */
  generalElegido: boolean;
}

export interface FilaDeRenglon extends FilaDelDetalle {
  tarjetaId: string;
  asistenciaId: string;
  trabajadorId: string;
  parte: string;
  horas: string | null;
  cantidad: string | null;
  forma: FormaDelDia['forma'];
  unidad: string | null;
  usaJornalDeLaPersona: boolean;
  precio: string | null;
  precioDeLaborId: string | null;
  precioPendiente: boolean;
  /** Los dos estimados del costo (PL-DIA-8b); nulos si falta un dato o el día lo revisa la oficina. */
  importeEstimado: string | null;
  complementoEstimado: string | null;
  novedadId: string | null;
}

export interface FilaDeRevision extends FilaDelDetalle {
  asistenciaId: string;
  trabajadorId: string;
  causa: dia.CausaDeRevision;
  horas: string | null;
}

export interface RepositorioDeDias {
  /** `false`: esa cuadrilla ya tiene un día vigente en esa finca y fecha, lo vea o no quien guarda. */
  insertar(fila: FilaDeDia): Promise<boolean>;
  agregarAsistencias(filas: FilaDeAsistencia[]): Promise<void>;
  agregarTarjetas(filas: FilaDeTarjeta[]): Promise<void>;
  agregarRenglones(filas: FilaDeRenglon[]): Promise<void>;
  agregarRevisiones(filas: FilaDeRevision[]): Promise<void>;
}

export interface LlaveDeBorrador {
  empresaId: string;
  usuarioId: string;
  cuadrillaId: string;
  localidadId: string;
  fecha: string;
}

export interface Borrador {
  contenido: unknown;
  versionBase: number | null;
  guardadoEn: Date;
}

/** Lo que alguien no terminó de escribir: cada quien ve y borra solo el suyo (§7.6). */
export interface RepositorioDeBorradores {
  buscar(llave: LlaveDeBorrador): Promise<Borrador | null>;
  /** Devuelve cuándo quedó guardado. */
  guardar(llave: LlaveDeBorrador, datos: { contenido: unknown; versionBase: number | null }): Promise<Date>;
  descartar(llave: LlaveDeBorrador): Promise<void>;
}

export interface DiaAnotado {
  id: string;
  quien: string | null;
  anotadoEn: Date;
}

export interface CondicionDelDia {
  localidadId: string;
  grupoDePagoId: string;
  /** Quien cobra solo comisión se ve en el día como quien tiene sueldo: estar en la cuadrilla no le paga el día. */
  tipoDePago: Exclude<TipoDePago, 'comision'>;
  jornada: Jornada;
  horasSemanales: string | null;
  /** El único concepto por día de su condición, o nulo: entonces el jornal de ley. */
  conceptoPorDiaId: string | null;
  /** La fecha ancla de su grupo: de ella sale su semana de trabajo. */
  fechaAncla: string;
  esMadre: boolean;
  /** Lo que sigue solo lo usa el costo estimado (PL-DIA-8b): ninguna respuesta del día lo trae. */
  actividad: ActividadDeSalarioMinimo;
  salarioBase: string | null;
  unidadDelSalario: UnidadDelSalario | null;
  /** El valor que la condición o el concepto por día dan al jornal; nulo si sale del salario. */
  valorDelConceptoPorDia: string | null;
  departamentoCodigo: string | null;
}

export interface FormaLeida extends FormaDelDia {
  laborId: string;
  destinoDelCosto: DestinoDeLabor | null;
  variante: string | null;
  activa: boolean;
  /** La de la labor, para su mínimo; nula: la de la condición de la persona. */
  actividad: ActividadDeSalarioMinimo | null;
}

export interface RegistradoEnElDia {
  /** Diezmilésimas de día. */
  dias: number;
  /** Centésimas de hora. */
  horasExtra: number;
}

export interface ConsultasDeDias {
  anotado(cuadrillaId: string, localidadId: string, fecha: string): Promise<DiaAnotado | null>;
  hayJornada(cuadrillaId: string, localidadId: string, fecha: string): Promise<boolean>;
  /** Solo de las personas que el usuario ve y tienen condición vigente en la fecha. */
  condiciones(trabajadorIds: string[], fecha: string): Promise<Map<string, CondicionDelDia>>;
  nombres(trabajadorIds: string[]): Promise<Map<string, { nombre: string; codigo: string }>>;
  /** Toma primero las labores y después las formas: un cambio de precio espera a que se guarde el día. */
  tomarFormas(formaIds: string[]): Promise<Map<string, FormaLeida>>;
  conceptosDelDia(): Promise<{ jornal: string; horasExtra: string; enDescanso: string }>;
  /** Lo que cada persona ya tiene ese día en cualquier lado (§6.6), sin contar el día `sinDia`. */
  registrado(trabajadorIds: string[], fecha: string, sinDia?: string): Promise<Map<string, RegistradoEnElDia>>;
  /** Quienes ya tienen aprobado el finiquito de la relación que cubre la fecha. */
  conFiniquitoAprobado(trabajadorIds: string[], fecha: string): Promise<Set<string>>;
  /** Quienes tienen anotada una ausencia que cubre la fecha (vacaciones, permiso, suspensión…). */
  conAusencia(trabajadorIds: string[], fecha: string): Promise<Set<string>>;
  /** Cuántos días trabajó cada quien entre las dos fechas, en cualquier lado. */
  diasTrabajados(trabajadorIds: string[], desde: string, hasta: string): Promise<Map<string, number>>;
  /** Jornadas ordinarias acumuladas entre las dos fechas, de lo que el usuario ve. */
  jornadasOrdinarias(trabajadorIds: string[], desde: string, hasta: string): Promise<Map<string, number>>;
  /** Para los últimos sábados anotados de la cuadrilla antes de la fecha: ¿todos pidieron salir antes? */
  sabadosAnteriores(cuadrillaId: string, fecha: string, cuantos: number): Promise<boolean[]>;
  /** Los asuetos activos que concede la empresa: los de esas localidades y los de todas (localidad nula). */
  asuetosDeLaEmpresa(localidadIds: string[]): Promise<AsuetoDeLaEmpresa[]>;
  /** Las unidades que la oficina anotó a mano ese día: el tope de días no las ve. */
  unidadesAMano(trabajadorIds: string[], fecha: string): Promise<Map<string, string>>;
}

export type AsuetoDeLaEmpresa = AsuetoConcedido;

export interface PersonaPropuesta {
  trabajadorId: string;
  prestado: boolean;
  /** `false`: ya no tiene condición vigente ese día. */
  contratado: boolean;
  /** Se contrató después del último día de la cuadrilla. */
  nuevo?: boolean;
  /** No viene marcado aunque esté contratado: es nuevo, o no se sabe si es de esta cuadrilla. */
  sinMarcar?: boolean;
}

export interface CuadrillaDeLaPropuesta {
  cuadrillaId: string;
  localidadId: string;
  grupoDePagoId: string;
  fecha: string;
}

export interface UltimoConGente {
  fecha: string;
  personas: string[];
}

export interface CantidadesDeAntes {
  porPersona: number;
  total: number;
  /** El día del total mayor. */
  fecha: string;
}

export type FormaPropuesta = Omit<FormaDeLaPantalla, 'tienePrecio' | 'enSiembra' | 'antes'> & {
  usaJornalDeLaPersona: boolean;
  laborId: string;
  /** El de su labor: una de administración o de ventas no se anota en una siembra. */
  destinoDelCosto: string | null;
};

export interface ConsultasDeLaPropuesta {
  /** La gente de los últimos cinco días anotados y las altas posteriores; sin días, la de su finca y grupo (§8.3). */
  personas(de: CuadrillaDeLaPropuesta): Promise<PersonaPropuesta[]>;
  /** El último día en que alguien vino, para decir si vino la misma gente. */
  ultimoConGente(de: CuadrillaDeLaPropuesta): Promise<UltimoConGente | null>;
  /** El primer día con gente posterior, si no hay ninguno anterior a la fecha; si no, nulo. */
  gentePosteriorDesde(de: CuadrillaDeLaPropuesta): Promise<string | null>;
  /** Lo mayor anotado por forma a destajo desde `desde` y antes de la fecha, para avisar de una cantidad rara. */
  cantidadesDeAntes(de: CuadrillaDeLaPropuesta, desde: string): Promise<Map<string, CantidadesDeAntes>>;
  /** Las labores del último día que tuvo labores, sin cantidades ni horas y sin las formas inactivas. */
  tarjetas(de: CuadrillaDeLaPropuesta): Promise<TarjetaDeLaPantalla[]>;
  /** Las formas activas de labores activas, sin precios. */
  formas(): Promise<FormaPropuesta[]>;
  diasEntre(de: CuadrillaDeLaPropuesta, desde: string): Promise<{ fecha: string; diaId: string }[]>;
  /** Las cuadrillas propias y abiertas que el usuario ve, por nombre. */
  cuadrillas(): Promise<CuadrillaParaElDia[]>;
  /** Contratados ese día cuyo nombre o código coincide, de los que el usuario ve; unos pocos, por nombre. */
  contratadosQueCoinciden(buscar: string, fecha: string): Promise<string[]>;
}
