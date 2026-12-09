import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  CAUSAS_DE_FIN,
  type CausaDeFin,
  type DatosDeRelacion,
  type TerminacionDeRelacion,
} from './datos-de-relacion.js';
import { TIPOS_DE_CONTRATO } from './datos-de-puesto.js';
import { RelacionEnOtroEstado, TrabajadorInvalido } from './errores-de-trabajador.js';
import { esFechaIso } from './fecha-iso.js';
import { textoAcotado } from './reglas-de-puesto.js';

export type RelacionId = Identificador<'RelacionLaboral'>;

/** Dónde se ve la relación: la localidad y el grupo de pago del trabajador (copia para el alcance). */
export interface UbicacionDeRelacion {
  localidadId: string;
  grupoDePagoId: string | null;
}

export interface PropiedadesDeRelacion extends DatosDeRelacion, UbicacionDeRelacion {
  id: RelacionId;
  empresaId: Identificador<'Empresa'>;
  trabajadorId: string;
  fechaDeFin: string | null;
  causaDeFin: CausaDeFin | null;
}

function exigirFecha(fecha: string | null, campo: string): void {
  if (fecha !== null && !esFechaIso(fecha)) throw new TrabajadorInvalido(`"${campo}" no es una fecha válida.`);
}

/** Los datos de la relación revisados: contrato, fechas y textos. */
export function validarDatosDeRelacion(datos: DatosDeRelacion): DatosDeRelacion {
  if (!TIPOS_DE_CONTRATO.includes(datos.tipoDeContrato))
    throw new TrabajadorInvalido('El tipo de contrato no es válido.');
  exigirFecha(datos.fechaDeInicio, 'Fecha de inicio');
  exigirFecha(datos.fechaDeFinEstimada, 'Fecha de fin estimada');
  exigirFecha(datos.fechaDeRegistroMintrab, 'Fecha de registro en el MINTRAB');
  const indefinido = datos.tipoDeContrato === 'indefinido';
  if (indefinido !== (datos.fechaDeFinEstimada === null)) {
    throw new TrabajadorInvalido(
      indefinido
        ? 'Un contrato indefinido no lleva fecha de fin estimada.'
        : 'Un contrato por plazo u obra lleva su fecha de fin estimada.',
    );
  }
  if (datos.fechaDeFinEstimada !== null && datos.fechaDeFinEstimada < datos.fechaDeInicio) {
    throw new TrabajadorInvalido('La fecha de fin estimada no puede ser anterior al inicio.');
  }
  return { ...datos, observaciones: textoAcotado(datos.observaciones, 'Observaciones', 300) };
}

/**
 * Cada vez que una persona trabaja para la empresa (`docs/modulos/diseno-planilla.md` §3.5): reingresar es otra
 * relación. Que no se traslape con otra lo revisan el caso de uso y la base.
 */
export class RelacionLaboral extends Entidad<RelacionId> {
  private constructor(private propiedades: PropiedadesDeRelacion) {
    super(propiedades.id);
  }

  static crear(
    empresaId: Identificador<'Empresa'>,
    nueva: { trabajadorId: string; datos: DatosDeRelacion; ubicacion: UbicacionDeRelacion },
  ): RelacionLaboral {
    return new RelacionLaboral({
      ...validarDatosDeRelacion(nueva.datos),
      ...nueva.ubicacion,
      id: Identificador.nuevo(),
      empresaId,
      trabajadorId: nueva.trabajadorId,
      fechaDeFin: null,
      causaDeFin: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeRelacion): RelacionLaboral {
    return new RelacionLaboral(propiedades);
  }

  get vigente(): boolean {
    return this.propiedades.fechaDeFin === null;
  }

  /** @throws RelacionEnOtroEstado si ya terminó. @throws TrabajadorInvalido si la fecha o la causa no valen. */
  terminar({ fechaDeFin, causaDeFin }: TerminacionDeRelacion): void {
    if (!this.vigente) throw new RelacionEnOtroEstado('La relación laboral ya terminó.');
    exigirFecha(fechaDeFin, 'Fecha de fin');
    if (fechaDeFin < this.propiedades.fechaDeInicio) {
      throw new TrabajadorInvalido('La relación no puede terminar antes de empezar.');
    }
    if (!CAUSAS_DE_FIN.includes(causaDeFin)) throw new TrabajadorInvalido('La causa de fin no es válida.');
    this.propiedades = { ...this.propiedades, fechaDeFin, causaDeFin };
  }

  /** @throws RelacionEnOtroEstado si sigue vigente. */
  reabrir(): void {
    if (this.vigente) throw new RelacionEnOtroEstado('La relación laboral sigue vigente.');
    this.propiedades = { ...this.propiedades, fechaDeFin: null, causaDeFin: null };
  }

  /** Copia la localidad y el grupo del trabajador. */
  ubicar(ubicacion: UbicacionDeRelacion): void {
    this.propiedades = { ...this.propiedades, ...ubicacion };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeRelacion> {
    return { ...this.propiedades };
  }
}
