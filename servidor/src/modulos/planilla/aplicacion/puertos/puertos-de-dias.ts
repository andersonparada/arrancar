import type { Jornada, TipoDePago } from '../../dominio/datos-de-puesto.js';
import type * as dia from '../../dominio/dias-de-cuadrilla/datos-del-dia.js';
import type { FormaDelDia } from '../../dominio/dias-de-cuadrilla/persona-del-dia.js';
import type { FormaDeLaPantalla, TarjetaDeLaPantalla } from '../dto/dia-de-cuadrilla.dto.js';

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
}

export interface FilaDeTarjeta extends FilaDelDetalle {
  formaDeLaborId: string;
  orden: number;
  cadaUnoEnLoSuyo: boolean;
  modoDeCantidad: dia.ModoDeCantidad | null;
  totalDelGrupo: string | null;
  descripcion: string;
  textoDelLugar: string | null;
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
  novedadId: string | null;
}

export interface RepositorioDeDias {
  /** `false`: esa cuadrilla ya tiene un día vigente en esa finca y fecha, lo vea o no quien guarda. */
  insertar(fila: FilaDeDia): Promise<boolean>;
  agregarAsistencias(filas: FilaDeAsistencia[]): Promise<void>;
  agregarTarjetas(filas: FilaDeTarjeta[]): Promise<void>;
  agregarRenglones(filas: FilaDeRenglon[]): Promise<void>;
}

export interface DiaAnotado {
  id: string;
  quien: string | null;
  anotadoEn: Date;
}

export interface CondicionDelDia {
  localidadId: string;
  grupoDePagoId: string;
  tipoDePago: TipoDePago;
  jornada: Jornada;
  horasSemanales: string | null;
  /** El único concepto por día de su condición, o nulo: entonces el jornal de ley. */
  conceptoPorDiaId: string | null;
}

export interface FormaLeida extends FormaDelDia {
  variante: string | null;
  activa: boolean;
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
  conceptosDelDia(): Promise<{ jornal: string; horasExtra: string }>;
  /** Lo que cada persona ya tiene ese día en cualquier lado (§6.6). */
  registrado(trabajadorIds: string[], fecha: string): Promise<Map<string, RegistradoEnElDia>>;
  /** Las unidades que la oficina anotó a mano ese día: el tope de días no las ve. */
  unidadesAMano(trabajadorIds: string[], fecha: string): Promise<Map<string, string>>;
}

export interface PersonaPropuesta {
  trabajadorId: string;
  prestado: boolean;
  /** `false`: ya no tiene condición vigente ese día. */
  contratado: boolean;
}

export interface CuadrillaDeLaPropuesta {
  cuadrillaId: string;
  localidadId: string;
  grupoDePagoId: string;
  fecha: string;
}

export type FormaPropuesta = Omit<FormaDeLaPantalla, 'tienePrecio'> & { usaJornalDeLaPersona: boolean };

export interface ConsultasDeLaPropuesta {
  /** La gente de los últimos cinco días anotados y las altas posteriores; sin días, la de su finca y grupo (§8.3). */
  personas(de: CuadrillaDeLaPropuesta): Promise<PersonaPropuesta[]>;
  /** Las labores del último día anotado, sin cantidades ni horas y sin las formas inactivas. */
  tarjetas(de: CuadrillaDeLaPropuesta): Promise<TarjetaDeLaPantalla[]>;
  /** Las formas activas de labores activas, sin precios. */
  formas(): Promise<FormaPropuesta[]>;
  diasEntre(de: CuadrillaDeLaPropuesta, desde: string): Promise<{ fecha: string; diaId: string }[]>;
}
