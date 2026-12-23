import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { DatosDeLabor } from './datos-de-labor.js';
import { LaborInvalida } from './errores-de-labor.js';

const MAXIMO_DEL_NOMBRE = 60;

export type LaborId = Identificador<'Labor'>;

export interface PropiedadesDeLabor extends DatosDeLabor {
  id: LaborId;
  empresaId: Identificador<'Empresa'>;
  activo: boolean;
}

function datosValidos(datos: DatosDeLabor): DatosDeLabor {
  const nombre = datos.nombre.trim();
  if (nombre.length === 0 || nombre.length > MAXIMO_DEL_NOMBRE) {
    throw new LaborInvalida(`El nombre de la labor lleva de 1 a ${MAXIMO_DEL_NOMBRE} letras.`);
  }
  return { ...datos, nombre };
}

/** Un trabajo que se hace en la empresa («Corte», «Limpieza»); cómo se paga lo dicen sus formas. */
export class Labor extends Entidad<LaborId> {
  private constructor(private propiedades: PropiedadesDeLabor) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeLabor): Labor {
    return new Labor({ ...datosValidos(datos), id: Identificador.nuevo(), empresaId, activo: true });
  }

  static reconstruir(propiedades: PropiedadesDeLabor): Labor {
    return new Labor(propiedades);
  }

  cambiarDatos(datos: DatosDeLabor): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  cambiarEstado(activo: boolean): void {
    this.propiedades = { ...this.propiedades, activo };
  }

  instantanea(): Readonly<PropiedadesDeLabor> {
    return { ...this.propiedades };
  }
}
