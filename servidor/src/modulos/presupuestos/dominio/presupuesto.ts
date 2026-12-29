import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { PresupuestoInvalido, PresupuestoNoEditable } from './errores-de-presupuestos.js';
import { desplazarMes, esPrimerDiaDeMes } from './meses.js';

export type PresupuestoId = Identificador<'Presupuesto'>;

export const ESTADOS_DE_PRESUPUESTO = ['borrador', 'aprobado', 'cerrado'] as const;
export type EstadoDePresupuesto = (typeof ESTADOS_DE_PRESUPUESTO)[number];

/** Contra qué se compara; se fija al aprobar, según los módulos que la cuenta tenga encendidos. */
export const FUENTES_DEL_REAL = ['contabilidad', 'libro_de_compras', 'ninguna'] as const;
export type FuenteDelReal = (typeof FUENTES_DEL_REAL)[number];

export const LARGO_DEL_NOMBRE_DE_PRESUPUESTO = 100;
export const MAXIMO_DE_MESES = 24;
/** Tope de renglones de un presupuesto: lo mismo que trae, como máximo, un archivo de Excel. */
export const MAXIMO_DE_RENGLONES_POR_PRESUPUESTO = 5000;

/** @throws PresupuestoInvalido si con los nuevos se pasa del tope de renglones. */
export function exigirCupoDeRenglones(actuales: number, nuevos = 1): void {
  if (actuales + nuevos > MAXIMO_DE_RENGLONES_POR_PRESUPUESTO) {
    const tope = MAXIMO_DE_RENGLONES_POR_PRESUPUESTO.toLocaleString('en-US');
    throw new PresupuestoInvalido(`Un presupuesto lleva hasta ${tope} renglones.`);
  }
}

/** Lo que el usuario puede escribir de un presupuesto. */
export interface DatosDePresupuesto {
  nombre: string;
  /** Primer día del mes; el inicio es libre, porque una siembra cruza el año. */
  mesInicial: string;
  meses: number;
}

export interface PropiedadesDePresupuesto extends DatosDePresupuesto {
  id: PresupuestoId;
  empresaId: Identificador<'Empresa'>;
  estado: EstadoDePresupuesto;
  fuenteDelReal: FuenteDelReal | null;
  aprobadoPor: string | null;
  aprobadoEn: Date | null;
  esPrincipal: boolean;
}

export interface Aprobacion {
  usuarioId: string;
  en: Date;
  fuente: FuenteDelReal;
  esPrincipal: boolean;
}

function datosValidos(datos: DatosDePresupuesto): DatosDePresupuesto {
  const nombre = datos.nombre.trim();
  if (!nombre || nombre.length > LARGO_DEL_NOMBRE_DE_PRESUPUESTO)
    throw new PresupuestoInvalido(`"Nombre" lleva de 1 a ${LARGO_DEL_NOMBRE_DE_PRESUPUESTO} caracteres.`);
  if (!esPrimerDiaDeMes(datos.mesInicial))
    throw new PresupuestoInvalido('El mes inicial debe ser el primer día de un mes.');
  if (!Number.isInteger(datos.meses) || datos.meses < 1 || datos.meses > MAXIMO_DE_MESES)
    throw new PresupuestoInvalido(`El presupuesto dura de 1 a ${MAXIMO_DE_MESES} meses.`);
  return { nombre, mesInicial: datos.mesInicial, meses: datos.meses };
}

/** Lo planeado de una empresa en un rango de meses. Nace en borrador; aprobado, ya no se reescribe. */
export class Presupuesto extends Entidad<PresupuestoId> {
  private constructor(private propiedades: PropiedadesDePresupuesto) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDePresupuesto): Presupuesto {
    return new Presupuesto({
      ...datosValidos(datos),
      empresaId,
      id: Identificador.nuevo(),
      estado: 'borrador',
      fuenteDelReal: null,
      aprobadoPor: null,
      aprobadoEn: null,
      esPrincipal: false,
    });
  }

  static reconstruir(propiedades: PropiedadesDePresupuesto): Presupuesto {
    return new Presupuesto(propiedades);
  }

  /** @throws PresupuestoNoEditable si ya no es borrador. */
  exigirBorrador(): void {
    if (this.propiedades.estado !== 'borrador') throw new PresupuestoNoEditable();
  }

  /** @throws PresupuestoInvalido si el mes queda fuera del presupuesto. */
  exigirMes(mes: string): void {
    const { mesInicial, meses } = this.propiedades;
    if (mes < mesInicial || mes >= desplazarMes(mesInicial, meses))
      throw new PresupuestoInvalido('El mes está fuera del presupuesto.');
  }

  cambiarDatos(datos: DatosDePresupuesto): void {
    this.exigirBorrador();
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  aprobar({ usuarioId, en, fuente, esPrincipal }: Aprobacion): void {
    this.exigirBorrador();
    this.propiedades = {
      ...this.propiedades,
      estado: 'aprobado',
      fuenteDelReal: fuente,
      aprobadoPor: usuarioId,
      aprobadoEn: en,
      esPrincipal,
    };
  }

  /** El principal es el que responde por sus meses entre los aprobados. */
  marcarPrincipal(esPrincipal: boolean): void {
    if (this.propiedades.estado === 'borrador')
      throw new PresupuestoInvalido('Apruebe el presupuesto antes de marcarlo como principal.');
    this.propiedades = { ...this.propiedades, esPrincipal };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDePresupuesto> {
    return { ...this.propiedades };
  }
}
