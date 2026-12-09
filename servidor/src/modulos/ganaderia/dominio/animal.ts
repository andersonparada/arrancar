import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { esCategoriaDeSexo } from './categorias.js';
import type {
  CopiasDelAnimal,
  DatosDelAnimal,
  IdentificacionDelAnimal,
  OrigenDeAnimal,
  Propiedad,
  Proposito,
  PropiedadesDelAnimal as PropiedadesSinIdentidad,
} from './datos-del-animal.js';
import { identificacionValida, nacioEnLaFinca } from './identificacion-del-animal.js';
import {
  datosDeControlValidos,
  descripcionValida,
  exigirCategoriaDe,
  exigirDetalleDeOrigen,
} from './reglas-del-animal.js';

export type AnimalId = Identificador<'Animal'>;

export interface PropiedadesDeAnimal extends PropiedadesSinIdentidad {
  id: AnimalId;
  empresaId: Identificador<'Empresa'>;
}

/** Lo necesario para dar de alta un animal: sus datos, de dónde viene y cómo arranca su historia. */
export interface AnimalNuevo extends DatosDelAnimal, CopiasDelAnimal {
  origen: OrigenDeAnimal;
}

/** Las partes de los datos que se corrigen juntas al editar (sin la identificación, que tiene su propio cambio). */
export type DatosEditablesDelAnimal = Omit<DatosDelAnimal, keyof IdentificacionDelAnimal>;

/** Animal del hato de la empresa. Sus reglas van aquí, en el dominio. */
export class Animal extends Entidad<AnimalId> {
  private constructor(private propiedades: PropiedadesDeAnimal) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, nuevo: AnimalNuevo): Animal {
    const id = Identificador.nuevo<'Animal'>();
    const animal = new Animal({ ...nuevo, id, empresaId, estado: 'en_hato' });
    animal.validar();
    exigirCategoriaDe(nuevo.especie, nuevo.sexo, nuevo.categoria);
    return animal;
  }

  static reconstruir(propiedades: PropiedadesDeAnimal): Animal {
    return new Animal(propiedades);
  }

  /** Corrige lo descriptivo y lo que fija la categoría; la identificación y las copias no se tocan. */
  cambiarDatos(datos: DatosEditablesDelAnimal): void {
    this.propiedades = { ...this.propiedades, ...datos };
    this.validar();
  }

  /** @throws AreteObligatorio, AreteInvalido o DiioInvalido si la nueva identificación no es válida. */
  cambiarIdentificacion(identificacion: IdentificacionDelAnimal): void {
    const nueva = identificacionValida(identificacion, nacioEnLaFinca(this.propiedades.origen));
    this.propiedades = { ...this.propiedades, ...nueva };
  }

  /** @throws CategoriaNoCorresponde si la categoría no es de su especie y su sexo. */
  reclasificar(categoria: string, proposito: Proposito): void {
    exigirCategoriaDe(this.propiedades.especie, this.propiedades.sexo, categoria);
    this.propiedades = { ...this.propiedades, categoria, proposito };
  }

  cambiarPropiedad(propiedad: Propiedad): void {
    this.propiedades = { ...this.propiedades, propiedad };
  }

  /** Si lo que se edita deja a la categoría actual sin sentido (cambió el sexo o la especie). */
  categoriaSigueSiendoValida(): boolean {
    const { especie, sexo, categoria } = this.propiedades;
    return esCategoriaDeSexo(especie, sexo, categoria);
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeAnimal> {
    return { ...this.propiedades };
  }

  private validar(): void {
    const { id, ...datos } = this.propiedades;
    datosDeControlValidos(datos);
    exigirDetalleDeOrigen(datos.origen, datos.detalleDeOrigen);
    descripcionValida(datos, id.valor);
    this.propiedades = { ...this.propiedades, ...identificacionValida(datos, nacioEnLaFinca(datos.origen)) };
  }
}
