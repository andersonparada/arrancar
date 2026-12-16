import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { ProteccionDeMaternidadInvalida, ProteccionSinCambios } from './errores-de-proteccion-de-maternidad.js';
import {
  validarAutorizacion,
  validarDatosDeProteccion,
  type ReglasDeLactancia,
  type AutorizacionJudicial,
  type DatosDeProteccion,
  type VigenciaDeLaRelacion,
} from './reglas-de-proteccion-de-maternidad.js';

export type ProteccionDeMaternidadId = Identificador<'ProteccionDeMaternidad'>;

/** De quién es la protección y dónde trabaja: la localidad y el grupo son copia de los de la relación (alcance). */
export interface UbicacionDeProteccion {
  empresaId: Identificador<'Empresa'>;
  trabajadorId: string;
  relacionId: string;
  localidadId: string;
  grupoDePagoId: string | null;
}

export interface PropiedadesDeProteccion extends DatosDeProteccion, UbicacionDeProteccion {
  id: ProteccionDeMaternidadId;
  /** El día en que la protección se cerró antes de lo previsto (el embarazo terminó sin parto, p. ej.). */
  fechaFinDeProteccion: string | null;
  autorizacion: AutorizacionJudicial | null;
  anuladaEn: string | null;
}

/** El contexto con que se valida una escritura: hoy y las fechas de la relación. */
export interface ContextoDeProteccion {
  hoy: string;
  relacion: VigenciaDeLaRelacion;
  /** Las cifras de la ley para la lactancia; sin ellas (soporte no las cargó) no se revisa la cota. */
  lactancia?: ReglasDeLactancia | null;
}

/**
 * La protección de una persona contra el despido por embarazo o lactancia (CT arts. 151 c, 152 y 153;
 * `docs/modulos/diseno-planilla.md` §34). Guarda solo fechas y, si la hay, la autorización judicial: nunca diagnóstico,
 * archivos ni texto libre. Es un dato de salud: nada de ella sale en las fichas, listas ni reportes de Planilla.
 */
export class ProteccionDeMaternidad extends Entidad<ProteccionDeMaternidadId> {
  private constructor(private propiedades: PropiedadesDeProteccion) {
    super(propiedades.id);
  }

  /** @throws ProteccionDeMaternidadInvalida */
  static crear(
    ubicacion: UbicacionDeProteccion,
    datos: DatosDeProteccion,
    contexto: ContextoDeProteccion,
  ): ProteccionDeMaternidad {
    validarDatosDeProteccion(datos, contexto);
    return new ProteccionDeMaternidad({
      ...ubicacion,
      ...datos,
      id: Identificador.nuevo(),
      fechaFinDeProteccion: null,
      autorizacion: null,
      anuladaEn: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeProteccion): ProteccionDeMaternidad {
    return new ProteccionDeMaternidad(propiedades);
  }

  /** @throws ProteccionSinCambios si está anulada. @throws ProteccionDeMaternidadInvalida */
  corregir(datos: DatosDeProteccion, contexto: ContextoDeProteccion): void {
    this.exigirNoAnulada();
    validarDatosDeProteccion(datos, contexto);
    this.propiedades = { ...this.propiedades, ...datos };
    this.exigirCierreCoherente();
  }

  /** Cierra la protección el día indicado. @throws ProteccionSinCambios si está anulada o ya cerrada. */
  cerrar(fecha: string): void {
    this.exigirNoAnulada();
    if (this.propiedades.fechaFinDeProteccion !== null) throw new ProteccionSinCambios('cerrada');
    this.propiedades = { ...this.propiedades, fechaFinDeProteccion: fecha };
    this.exigirCierreCoherente();
  }

  /** Anota la autorización judicial. @throws ProteccionSinCambios si está anulada. */
  autorizar(autorizacion: AutorizacionJudicial): void {
    this.exigirNoAnulada();
    this.propiedades = { ...this.propiedades, autorizacion: validarAutorizacion(autorizacion) };
  }

  /** @throws ProteccionSinCambios si ya estaba anulada. */
  anular(en: string): void {
    this.exigirNoAnulada();
    this.propiedades = { ...this.propiedades, anuladaEn: en };
  }

  /** El último día de la protección: el cierre o el fin de la lactancia, el que llegue primero; `null` mientras siga abierta. */
  finDeLaProteccion(): string | null {
    const { fechaFinDeProteccion, fechaFinDeLactancia } = this.propiedades;
    const fechas = [fechaFinDeProteccion, fechaFinDeLactancia].filter((fecha): fecha is string => fecha !== null);
    return fechas.length === 0 ? null : fechas.reduce((menor, fecha) => (fecha < menor ? fecha : menor));
  }

  /** ¿Es de esa relación? Una persona puede tener un registro por relación (reingreso). */
  esDeLaRelacion(relacionId: string): boolean {
    return this.propiedades.relacionId === relacionId;
  }

  estaProtegidaEn(fecha: string): boolean {
    const fin = this.finDeLaProteccion();
    return (
      this.propiedades.anuladaEn === null && this.propiedades.fechaDeAviso <= fecha && (fin === null || fecha <= fin)
    );
  }

  estaAutorizada(): boolean {
    return this.propiedades.autorizacion !== null;
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeProteccion> {
    return { ...this.propiedades };
  }

  private exigirNoAnulada(): void {
    if (this.propiedades.anuladaEn !== null) throw new ProteccionSinCambios('anulada');
  }

  private exigirCierreCoherente(): void {
    const { fechaFinDeProteccion, fechaDeAviso } = this.propiedades;
    if (fechaFinDeProteccion !== null && fechaFinDeProteccion < fechaDeAviso) {
      throw new ProteccionDeMaternidadInvalida('El cierre no puede ser anterior al aviso.');
    }
  }
}
