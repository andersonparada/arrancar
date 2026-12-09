import { Entidad } from '../../core/compartido/dominio/entidad.js';
import type { Identificador } from '../../core/compartido/dominio/identificador.js';
import { fechaDeCarencia } from './carencia.js';
import { exigirFecha } from './datos-de-ciclo.js';
import { exigirAplicacionValida, type DatosDeAplicacion } from './datos-de-aplicacion.js';
import { AplicacionInvalida, AplicacionYaAnulada } from './errores-de-aplicaciones.js';

/** Lo máximo que cabe en `numeric(14,2)`, en centavos. */
const MAXIMO_EN_CENTAVOS = 99_999_999_999_999;

export type AplicacionId = Identificador<'Aplicacion'>;
export type EstadoDeAplicacion = 'vigente' | 'anulada';

export interface AnulacionDeAplicacion {
  fecha: string;
  motivo: string;
}

export interface PropiedadesDeAplicacion extends DatosDeAplicacion {
  id: AplicacionId;
  empresaId: Identificador<'Empresa'>;
  anio: number;
  numero: number;
  /** Lo que respondió Inventarios, más lo que sumaron los recálculos. En centavos. */
  costoTotalCentavos: number;
  carenciaHasta: string | null;
  estado: EstadoDeAplicacion;
  anulacion: AnulacionDeAplicacion | null;
}

/** Quién es la aplicación: su id (el mismo que Inventarios guarda como origen), la empresa, el año y el número. */
export interface IdentidadDeAplicacion {
  id: AplicacionId;
  empresaId: Identificador<'Empresa'>;
  anio: number;
  numero: number;
}

/**
 * Los insumos que salieron de la bodega para un ciclo (`diseno-cultivos.md` §5.10): su costo es el que respondió
 * Inventarios, y la carencia es la fecha hasta la que no se cosecha. Una vez registrada solo se anula.
 */
export class Aplicacion extends Entidad<AplicacionId> {
  private constructor(private propiedades: PropiedadesDeAplicacion) {
    super(propiedades.id);
  }

  /**
   * Suma el costo de los renglones, calcula la carencia y valida las reglas.
   * @throws AplicacionInvalida si los datos no cumplen las reglas o el costo es demasiado grande.
   */
  static registrar(identidad: IdentidadDeAplicacion, datos: DatosDeAplicacion): Aplicacion {
    exigirAplicacionValida(datos);
    const costoTotalCentavos = datos.renglones.reduce((suma, renglon) => suma + renglon.costoCentavos, 0);
    if (costoTotalCentavos > MAXIMO_EN_CENTAVOS)
      throw new AplicacionInvalida('El costo de la aplicación es demasiado grande.');
    const insumos = datos.renglones.map(({ diasDeCarencia }) => ({ fecha: datos.fecha, diasDeCarencia }));
    return new Aplicacion({
      ...datos,
      ...identidad,
      costoTotalCentavos,
      carenciaHasta: fechaDeCarencia(insumos),
      estado: 'vigente',
      anulacion: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeAplicacion): Aplicacion {
    return new Aplicacion(propiedades);
  }

  get costoTotalCentavos(): number {
    return this.propiedades.costoTotalCentavos;
  }

  /**
   * @throws AplicacionYaAnulada si ya estaba anulada.
   * @throws AplicacionInvalida si falta el motivo, es muy largo o la fecha es anterior a la aplicación.
   */
  anular(anulacion: AnulacionDeAplicacion): void {
    if (this.propiedades.estado === 'anulada') throw new AplicacionYaAnulada();
    const motivo = anulacion.motivo.trim();
    if (!motivo || motivo.length > 300)
      throw new AplicacionInvalida('El motivo de la anulación lleva de 1 a 300 caracteres.');
    exigirFecha(anulacion.fecha, 'Fecha de la anulación');
    if (anulacion.fecha < this.propiedades.fecha)
      throw new AplicacionInvalida('La anulación no puede ser anterior a la fecha de la aplicación.');
    this.propiedades = { ...this.propiedades, estado: 'anulada', anulacion: { ...anulacion, motivo } };
  }

  instantanea(): Readonly<PropiedadesDeAplicacion> {
    return { ...this.propiedades };
  }
}
