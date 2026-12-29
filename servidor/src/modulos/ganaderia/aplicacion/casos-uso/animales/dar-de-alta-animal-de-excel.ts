import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { normalizar } from '../../../../core/intercambio/aplicacion/columnas.js';
import type { Especie } from '../../../dominio/especies.js';
import { ReferenciaDeFilaNoEncontrada } from '../../../dominio/errores-de-animales.js';
import { normalizarArete } from '../../../dominio/identificacion-del-animal.js';
import type { SolicitudDeAltaDeAnimal } from '../../dto/solicitudes-de-animal.dto.js';
import type { AltaRegistrada, DarDeAltaAnimal } from './dar-de-alta-animal.js';
import type { DependenciasDeAnimales } from './dependencias-de-animales.js';
import type { SembrarRazas } from '../razas/sembrar-razas.js';

/** Una fila del Excel del inventario inicial: lo que se escribe a mano, con las referencias por nombre o por arete. */
export type FilaDeAnimalDeExcel = Omit<
  SolicitudDeAltaDeAnimal,
  | 'origen'
  | 'razaId'
  | 'madreId'
  | 'padreId'
  | 'fierroId'
  | 'fierroAjeno'
  | 'propietarioId'
  | 'detalleDeRaza'
  | 'detalleDeOrigen'
> & {
  razaNombre: string | null;
  areteDeLaMadre: string | null;
  areteDelPadre: string | null;
  fierroNombre: string | null;
};

interface Catalogos {
  razas: Awaited<ReturnType<DependenciasDeAnimales['razas']['listar']>>;
  fierros: Awaited<ReturnType<DependenciasDeAnimales['fierros']['listar']>>;
}

type Necesarias = Pick<DependenciasDeAnimales, 'repositorio' | 'razas' | 'fierros'> & {
  darDeAlta: DarDeAltaAnimal;
  sembrarRazas: Pick<SembrarRazas, 'ejecutar'>;
};

/**
 * El inventario inicial desde Excel: cada fila pasa por el mismo caso de uso que el formulario, con el origen fijo en
 * `inventario_inicial`. La raza, el fierro y la madre y el padre se buscan entre lo que el operador ve; la madre y el
 * padre pueden estar antes en el mismo archivo (cada fila ya quedó guardada en la transacción de la importación).
 */
export class DarDeAltaAnimalDeExcel {
  /** Las razas y los fierros se leen una sola vez por importación: cada solicitud trae su propio operador. */
  private readonly catalogos = new WeakMap<Operador, Promise<Catalogos>>();

  constructor(private readonly dependencias: Necesarias) {}

  /** @throws ReferenciaDeFilaNoEncontrada si la raza, la madre o el padre no aparecen entre lo que se ve. */
  async ejecutar(operador: Operador, fila: FilaDeAnimalDeExcel): Promise<AltaRegistrada> {
    try {
      return await this.darDeAlta(operador, fila);
    } catch (error) {
      // La fila que falla se deshace, y con ella la siembra de razas que haya hecho: la siguiente vuelve a leer.
      this.catalogos.delete(operador);
      throw error;
    }
  }

  private async darDeAlta(operador: Operador, fila: FilaDeAnimalDeExcel): Promise<AltaRegistrada> {
    const { razaNombre, areteDeLaMadre, areteDelPadre, fierroNombre, ...datos } = fila;
    const solicitud: SolicitudDeAltaDeAnimal = {
      ...datos,
      origen: 'inventario_inicial',
      razaId: await this.raza(operador, razaNombre, fila.especie),
      detalleDeRaza: null,
      detalleDeOrigen: null,
      madreId: await this.animal(areteDeLaMadre, 'areteDeLaMadre', 'La madre'),
      padreId: await this.animal(areteDelPadre, 'areteDelPadre', 'El padre'),
      propietarioId: null,
      ...(await this.fierro(operador, fierroNombre)),
    };
    return this.dependencias.darDeAlta.registrar(operador, solicitud);
  }

  private catalogosDe(operador: Operador): Promise<Catalogos> {
    const guardados = this.catalogos.get(operador);
    if (guardados) return guardados;
    const nuevos = this.leerCatalogos(operador);
    this.catalogos.set(operador, nuevos);
    return nuevos;
  }

  private async leerCatalogos(operador: Operador): Promise<Catalogos> {
    const { razas, fierros, sembrarRazas } = this.dependencias;
    await sembrarRazas.ejecutar(operador);
    return { razas: await razas.listar(), fierros: await fierros.listar() };
  }

  private async raza(operador: Operador, nombre: string | null, especie: Especie): Promise<string | null> {
    if (nombre === null) return null;
    const { razas } = await this.catalogosDe(operador);
    const raza = razas.find((r) => r.especie === especie && normalizar(r.nombre) === normalizar(nombre));
    if (!raza) throw new ReferenciaDeFilaNoEncontrada(`No existe la raza «${nombre}» de esa especie.`, 'razaNombre');
    return raza.id;
  }

  /** El fierro de la empresa con ese nombre; si no es de la empresa, se guarda como fierro ajeno. */
  private async fierro(
    operador: Operador,
    nombre: string | null,
  ): Promise<{ fierroId: string | null; fierroAjeno: string | null }> {
    if (nombre === null) return { fierroId: null, fierroAjeno: null };
    const { fierros: propios } = await this.catalogosDe(operador);
    const propio = propios.find((f) => normalizar(f.nombre) === normalizar(nombre));
    return propio ? { fierroId: propio.id, fierroAjeno: null } : { fierroId: null, fierroAjeno: nombre };
  }

  private async animal(arete: string | null, campo: string, quien: string): Promise<string | null> {
    const normalizada = normalizarArete(arete);
    if (normalizada === null) return null;
    const animal = await this.dependencias.repositorio.buscarEnHatoPorArete(normalizada);
    if (!animal) throw new ReferenciaDeFilaNoEncontrada(`${quien} con arete ${normalizada} no está en el hato.`, campo);
    return animal.id.valor;
  }
}
