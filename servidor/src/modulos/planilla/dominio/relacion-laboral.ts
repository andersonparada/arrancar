import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  CAUSAS_DE_FIN,
  type CausaDeFin,
  type DatosDeRelacion,
  type RatificacionDeRenuncia,
  type TerminacionDeRelacion,
} from './datos-de-relacion.js';
import { RelacionEnOtroEstado, TrabajadorInvalido } from './errores-de-trabajador.js';
import {
  exigirAntiguedad,
  exigirFecha,
  exigirPapelesDelContrato,
  validarRatificacion,
  validarDatosDeRelacion,
} from './reglas-de-relacion.js';

const columnasDeRatificacion = (ratificacion: RatificacionDeRenuncia | null) => ({
  renunciaRatificadaEn: ratificacion?.fecha ?? null,
  actaDeRatificacion: ratificacion?.acta ?? null,
});

export type RelacionId = Identificador<'RelacionLaboral'>;

/** Dónde se ve la relación: la localidad y el grupo de pago del trabajador (copia para el alcance). */
export interface UbicacionDeRelacion {
  localidadId: string;
  grupoDePagoId: string | null;
}

/** Lo que se anota después de celebrar el contrato. */
export type PapelesDelContrato = Pick<DatosDeRelacion, 'fechaDeEnvioADgt' | 'constanciaVerbalEntregadaEn'>;

export interface PropiedadesDeRelacion extends DatosDeRelacion, UbicacionDeRelacion {
  id: RelacionId;
  empresaId: Identificador<'Empresa'>;
  trabajadorId: string;
  fechaDeFin: string | null;
  causaDeFin: CausaDeFin | null;
  renunciaRatificadaEn: string | null;
  actaDeRatificacion: string | null;
  /** El día en que se corrigió la fecha de ingreso; de ahí corre otra vez el plazo para enviar el contrato a la DGT. */
  inicioCorregidoEn: string | null;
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
      renunciaRatificadaEn: null,
      actaDeRatificacion: null,
      inicioCorregidoEn: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeRelacion): RelacionLaboral {
    return new RelacionLaboral(propiedades);
  }

  get vigente(): boolean {
    return this.propiedades.fechaDeFin === null;
  }

  /**
   * Cambia la fecha de ingreso mal escrita. La antigüedad la sigue si era la misma o si quedaba después; los papeles que
   * dicen la fecha anterior (constancia verbal, envío a la DGT) se dan por hacer otra vez.
   * @throws RelacionEnOtroEstado si ya terminó. @throws TrabajadorInvalido si la fecha no cabe en el contrato.
   */
  corregirInicio(fechaDeInicio: string, hoy: string): void {
    if (!this.vigente) throw new RelacionEnOtroEstado('La relación laboral ya terminó.');
    const { antiguedadDesde, fechaDeInicio: anterior } = this.propiedades;
    const sigueAlInicio = antiguedadDesde === anterior || antiguedadDesde > fechaDeInicio;
    this.propiedades = {
      ...this.propiedades,
      ...validarDatosDeRelacion({
        ...this.propiedades,
        fechaDeInicio,
        antiguedadDesde: sigueAlInicio ? fechaDeInicio : antiguedadDesde,
        fechaDeEnvioADgt: null,
        constanciaVerbalEntregadaEn: null,
      }),
      inicioCorregidoEn: hoy,
    };
  }

  /** @throws RelacionEnOtroEstado si ya terminó. @throws TrabajadorInvalido si la fecha, la causa o la ratificación no valen. */
  terminar({ fechaDeFin, causaDeFin, ratificacion }: TerminacionDeRelacion): void {
    if (!this.vigente) throw new RelacionEnOtroEstado('La relación laboral ya terminó.');
    exigirFecha(fechaDeFin, 'Fecha de fin');
    if (fechaDeFin < this.propiedades.fechaDeInicio) {
      throw new TrabajadorInvalido('La relación no puede terminar antes de empezar.');
    }
    if (!CAUSAS_DE_FIN.includes(causaDeFin)) throw new TrabajadorInvalido('La causa de fin no es válida.');
    const ratificada = validarRatificacion(causaDeFin, ratificacion ?? null);
    this.propiedades = { ...this.propiedades, fechaDeFin, causaDeFin, ...columnasDeRatificacion(ratificada) };
  }

  /** @throws RelacionEnOtroEstado si sigue vigente. */
  reabrir(): void {
    if (this.vigente) throw new RelacionEnOtroEstado('La relación laboral sigue vigente.');
    this.propiedades = { ...this.propiedades, fechaDeFin: null, causaDeFin: null, ...columnasDeRatificacion(null) };
  }

  /**
   * Cambia desde cuándo corre la antigüedad (CorregirAntiguedad: con motivo y auditoría).
   * @throws TrabajadorInvalido si es posterior al inicio de la relación o no es una fecha.
   */
  corregirAntiguedad(antiguedadDesde: string): void {
    exigirAntiguedad(antiguedadDesde, this.propiedades.fechaDeInicio);
    this.propiedades = { ...this.propiedades, antiguedadDesde };
  }

  /**
   * Anota el envío del contrato escrito a la DGT (CT art. 28) o la entrega de la constancia del contrato verbal (art. 27).
   * @throws TrabajadorInvalido si el dato no va con el tipo de contrato (escrito o verbal).
   */
  registrarPapeles(papeles: PapelesDelContrato): void {
    const nuevos = { ...this.propiedades, ...papeles };
    exigirPapelesDelContrato(nuevos);
    this.propiedades = nuevos;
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
