import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';

export type RubroId = Identificador<'Rubro'>;

/** Lo que mide un rubro (§5.1 del diseño): decide contra qué se compara y qué orígenes admite. */
export const MEDIDAS = ['ingreso', 'gasto', 'compra', 'inversion', 'solo_dinero'] as const;
export type MedidaDeRubro = (typeof MEDIDAS)[number];

export const LARGO_DEL_NOMBRE = 100;
export const LARGO_DEL_GRUPO = 60;

/** Lo que el usuario puede escribir de un rubro. */
export interface DatosDeRubro {
  nombre: string;
  grupo: string | null;
  orden: number;
  mide: MedidaDeRubro;
  mueveDinero: boolean;
  pagaIva: boolean;
  activo: boolean;
}

export interface PropiedadesDeRubro extends DatosDeRubro {
  id: RubroId;
  empresaId: Identificador<'Empresa'>;
}

/** Un dato del rubro no cumple sus reglas. */
export class RubroInvalido extends DatoInvalido {
  readonly codigo = 'rubro_invalido';
}

/** Un rubro que ya está en un presupuesto no cambia lo que mide. */
export class RubroConRenglones extends ReglaDeNegocioInfringida {
  readonly codigo = 'rubro_con_renglones';

  constructor() {
    super('El rubro ya está en un presupuesto: no se puede cambiar lo que mide.');
  }
}

/** @throws RubroInvalido si el texto pasa del largo permitido. */
function textoRecortado(texto: string, campo: string, maximo: number): string {
  const limpio = texto.trim();
  if (limpio.length > maximo) throw new RubroInvalido(`"${campo}" lleva hasta ${maximo} caracteres.`);
  return limpio;
}

/** El nombre es obligatorio; el grupo en blanco es «sin grupo». */
function datosValidos(datos: DatosDeRubro): DatosDeRubro {
  const nombre = textoRecortado(datos.nombre, 'Nombre', LARGO_DEL_NOMBRE);
  if (!nombre) throw new RubroInvalido('Escriba "Nombre".');
  const grupo = textoRecortado(datos.grupo ?? '', 'Grupo', LARGO_DEL_GRUPO) || null;
  return { ...datos, nombre, grupo };
}

/** Rubro de la empresa. Sus reglas van aquí, en el dominio. */
export class Rubro extends Entidad<RubroId> {
  private constructor(private propiedades: PropiedadesDeRubro) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeRubro): Rubro {
    return new Rubro({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeRubro): Rubro {
    return new Rubro(propiedades);
  }

  cambiarDatos(datos: DatosDeRubro): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeRubro> {
    return { ...this.propiedades };
  }
}
