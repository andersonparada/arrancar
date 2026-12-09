import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { DatosDeCondicion } from './datos-de-condicion.js';
import { CondicionConTraslape, TrabajadorInvalido } from './errores-de-trabajador.js';
import { diaAnterior, esFechaIso } from './fecha-iso.js';
import { validarDatosDeCondicion } from './reglas-de-condicion.js';

export type CondicionId = Identificador<'Condicion'>;

/** Las fechas de la relación que contiene a la condición. */
export interface VigenciaDeRelacion {
  fechaDeInicio: string;
  fechaDeFin: string | null;
}

export interface PropiedadesDeCondicion extends DatosDeCondicion {
  id: CondicionId;
  empresaId: Identificador<'Empresa'>;
  relacionId: string;
  /** Nula mientras rige; se pone sola al crear la siguiente. */
  vigenteHasta: string | null;
  /** Cuándo se envió a la DGT la modificación de contrato escrito que trae esta condición (CT art. 28). */
  fechaDeEnvioADgt: string | null;
}

/** @throws TrabajadorInvalido si la vigencia cae fuera de la relación. */
function exigirDentroDeLaRelacion(desde: string, relacion: VigenciaDeRelacion): void {
  if (desde < relacion.fechaDeInicio || (relacion.fechaDeFin !== null && desde > relacion.fechaDeFin)) {
    throw new TrabajadorInvalido('La condición debe empezar dentro de la relación laboral.');
  }
}

/**
 * Lo que rige el trabajo de una persona desde una fecha hasta la siguiente (`docs/modulos/diseno-planilla.md` §3.6).
 * Copia el puesto y se ajusta para la persona. Que no se traslape con otra de la misma relación lo revisan el caso de uso
 * y la base; que el puesto, los conceptos y el grupo existan lo revisan los casos de uso.
 */
export class Condicion extends Entidad<CondicionId> {
  private constructor(private propiedades: PropiedadesDeCondicion) {
    super(propiedades.id);
  }

  static crear(
    empresaId: Identificador<'Empresa'>,
    nueva: { relacionId: string; relacion: VigenciaDeRelacion; datos: DatosDeCondicion },
  ): Condicion {
    const datos = validarDatosDeCondicion(nueva.datos);
    exigirDentroDeLaRelacion(datos.vigenteDesde, nueva.relacion);
    return new Condicion({
      ...datos,
      id: Identificador.nuevo(),
      empresaId,
      relacionId: nueva.relacionId,
      vigenteHasta: null,
      fechaDeEnvioADgt: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeCondicion): Condicion {
    return new Condicion(propiedades);
  }

  /** Corrige lo escrito; la fecha desde la que rige no cambia (otra fecha es otra condición). */
  corregir(datos: Omit<DatosDeCondicion, 'vigenteDesde'>): void {
    const validos = validarDatosDeCondicion({ ...datos, vigenteDesde: this.propiedades.vigenteDesde });
    this.propiedades = { ...this.propiedades, ...validos };
  }

  /**
   * Termina el día anterior a la fecha de la condición siguiente.
   * @throws CondicionConTraslape si la nueva no empieza después de esta.
   */
  cerrarAntesDe(fechaDeLaSiguiente: string): void {
    const hasta = diaAnterior(fechaDeLaSiguiente);
    if (hasta < this.propiedades.vigenteDesde) throw new CondicionConTraslape();
    this.propiedades = { ...this.propiedades, vigenteHasta: hasta };
  }

  /** La reabre (se eliminó la siguiente) o la cierra en la fecha de fin de la relación. */
  fijarVigenteHasta(fecha: string | null): void {
    this.propiedades = { ...this.propiedades, vigenteHasta: fecha };
  }

  /**
   * Anota cuándo se envió a la DGT la modificación que trae la condición. Es lo único que se escribe en una condición que
   * ya tiene recibos (el disparador de la base lo permite).
   * @throws TrabajadorInvalido si la fecha no es del calendario o es anterior a la vigencia de la condición.
   */
  registrarEnvioADgt(fecha: string | null): void {
    if (fecha !== null && (!esFechaIso(fecha) || fecha < this.propiedades.vigenteDesde)) {
      throw new TrabajadorInvalido('La fecha de envío a la DGT no puede ser anterior a la vigencia de la condición.');
    }
    this.propiedades = { ...this.propiedades, fechaDeEnvioADgt: fecha };
  }

  /** ¿Rige en esa fecha? */
  rigeEn(fecha: string): boolean {
    const { vigenteDesde, vigenteHasta } = this.propiedades;
    return vigenteDesde <= fecha && (vigenteHasta === null || fecha <= vigenteHasta);
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeCondicion> {
    return { ...this.propiedades, conceptos: this.propiedades.conceptos.map((concepto) => ({ ...concepto })) };
  }
}
