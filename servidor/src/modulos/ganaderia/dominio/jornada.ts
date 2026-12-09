import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { CambioSinEfecto } from './errores-de-animales.js';

export const ACTIVIDADES_DE_JORNADA = [
  'pesaje',
  'sanidad',
  'palpacion',
  'servicios',
  'aretear',
  'destete',
  'conteo',
  'mixta',
] as const;
export type ActividadDeJornada = (typeof ACTIVIDADES_DE_JORNADA)[number];

export type JornadaId = Identificador<'Jornada'>;

/** Lo que se escribe al abrir una jornada. */
export interface DatosDeJornada {
  fecha: string;
  localidadId: string;
  loteId: string | null;
  actividad: ActividadDeJornada;
  responsable: string;
  observaciones: string | null;
}

export interface PropiedadesDeJornada extends DatosDeJornada {
  id: JornadaId;
  empresaId: Identificador<'Empresa'>;
  cerrada: boolean;
}

/** Un dato de la jornada no cumple sus reglas. */
export class JornadaInvalida extends DatoInvalido {
  readonly codigo = 'jornada_invalida';
}

/** La jornada está cerrada: no admite más capturas hasta reabrirla. */
export class JornadaCerrada extends ReglaDeNegocioInfringida {
  readonly codigo = 'jornada_cerrada';
}

/** Captura en serie de una finca y un día (la manga, una vacunación, una palpación). */
export class Jornada extends Entidad<JornadaId> {
  private constructor(private propiedades: PropiedadesDeJornada) {
    super(propiedades.id);
  }

  /** @throws JornadaInvalida si el responsable queda vacío o pasa de 120 caracteres. */
  static abrir(empresaId: Identificador<'Empresa'>, datos: DatosDeJornada): Jornada {
    const responsable = datos.responsable.trim();
    if (responsable.length === 0 || responsable.length > 120)
      throw new JornadaInvalida('El responsable lleva de 1 a 120 caracteres.');
    return new Jornada({ ...datos, responsable, empresaId, id: Identificador.nuevo(), cerrada: false });
  }

  static reconstruir(propiedades: PropiedadesDeJornada): Jornada {
    return new Jornada(propiedades);
  }

  /** @throws CambioSinEfecto si ya estaba cerrada. */
  cerrar(): void {
    if (this.propiedades.cerrada) throw new CambioSinEfecto('La jornada ya está cerrada.');
    this.propiedades = { ...this.propiedades, cerrada: true };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeJornada> {
    return { ...this.propiedades };
  }
}
