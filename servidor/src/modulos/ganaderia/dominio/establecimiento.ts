import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { Especie } from './especies.js';

export type EstablecimientoId = Identificador<'Establecimiento'>;

/** `ajena` es la finca de un tercero donde la empresa tiene ganado (`docs/modulos/diseno-ganaderia.md` §3.10). */
export const TENENCIAS_DE_ESTABLECIMIENTO = ['propia', 'arrendada', 'ajena'] as const;

export type TenenciaDeEstablecimiento = (typeof TENENCIAS_DE_ESTABLECIMIENTO)[number];

/** El CUE (código único de establecimiento pecuario) tiene 13 dígitos. */
export const FORMA_DEL_CUE = /^[0-9]{13}$/;

/** Lo que el usuario puede escribir de un establecimiento (los datos sanitarios de una finca). */
export interface DatosDeEstablecimiento {
  localidadId: string;
  cue: string | null;
  inscritoEnMaga: boolean;
  fechaDeInscripcion: string | null;
  georreferenciadoAnteSat: boolean;
  tenencia: TenenciaDeEstablecimiento;
  /** El tercero titular, si está registrado en Terceros. */
  titularId: string | null;
  /** Su nombre: copia del tercero, o texto libre cuando no hay tercero. */
  titular: string | null;
  especies: Especie[];
  observaciones: string | null;
}

export interface PropiedadesDeEstablecimiento extends DatosDeEstablecimiento {
  id: EstablecimientoId;
  empresaId: Identificador<'Empresa'>;
}

/** Un dato del establecimiento no cumple sus reglas. */
export class EstablecimientoInvalido extends DatoInvalido {
  readonly codigo = 'establecimiento_invalido';
}

/** El CUE no tiene 13 dígitos. */
export class CueInvalido extends DatoInvalido {
  readonly codigo = 'cue_invalido';
}

function revisarCue(cue: string | null): void {
  if (cue !== null && !FORMA_DEL_CUE.test(cue)) throw new CueInvalido('El CUE lleva exactamente 13 dígitos.');
}

/** La inscripción en el MAGA y su fecha van juntas. */
function revisarInscripcion({ inscritoEnMaga, fechaDeInscripcion }: DatosDeEstablecimiento): void {
  if (inscritoEnMaga !== (fechaDeInscripcion !== null))
    throw new EstablecimientoInvalido(
      'Si está inscrito en el MAGA escriba la fecha de inscripción; si no, déjela vacía.',
    );
}

/** Una finca arrendada o ajena es de alguien más: hay que decir de quién. */
function revisarTitular({ tenencia, titular }: DatosDeEstablecimiento): void {
  if (tenencia !== 'propia' && !titular)
    throw new EstablecimientoInvalido('Una finca arrendada o ajena necesita su titular.');
}

function revisarEspecies({ especies }: DatosDeEstablecimiento): void {
  if (new Set(especies).size !== especies.length)
    throw new EstablecimientoInvalido('Una especie no puede repetirse en el mismo establecimiento.');
}

function datosValidos(datos: DatosDeEstablecimiento): DatosDeEstablecimiento {
  revisarCue(datos.cue);
  revisarInscripcion(datos);
  revisarTitular(datos);
  revisarEspecies(datos);
  return datos;
}

/** Establecimiento de la empresa. Sus reglas van aquí, en el dominio. */
export class Establecimiento extends Entidad<EstablecimientoId> {
  private constructor(private propiedades: PropiedadesDeEstablecimiento) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeEstablecimiento): Establecimiento {
    return new Establecimiento({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeEstablecimiento): Establecimiento {
    return new Establecimiento(propiedades);
  }

  cambiarDatos(datos: DatosDeEstablecimiento): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeEstablecimiento> {
    return { ...this.propiedades };
  }
}
