import type { DefinicionConfiguracion } from '../../modulos-sistema/definicion-modulo.js';
import type { DestinoConfiguracion } from '../dominio/destino.js';
import type { Alcance, VariableDto } from './dto/variable.dto.js';
import { controlDeLaVariable } from './control-de-la-variable.js';
import type { CatalogoDeVariables, ValoresDeInstalacion } from './puertos/catalogo-de-variables.js';
import type { RepositorioConfiguraciones } from './puertos/repositorio-configuraciones.js';
import { resolverValor, valoresPorNivel, type OrigenValor, type ValoresPorNivel } from './resolucion.js';

interface Dependencias {
  repositorio: RepositorioConfiguraciones;
  catalogo: CatalogoDeVariables;
  instalacion: ValoresDeInstalacion;
}

/**
 * Valor efectivo de cada variable: el de la empresa, la cuenta o la instalación,
 * en ese orden, o el predeterminado. Es lo que usan los módulos para decidir su
 * comportamiento.
 */
export class LectorDeConfiguracion {
  constructor(private readonly dependencias: Dependencias) {}

  async obtener<Valor>(clave: string, destino: DestinoConfiguracion): Promise<Valor> {
    return (await this.obtenerVarias<Valor>([clave], destino)).get(clave) as Valor;
  }

  /** Varias claves con una sola lectura de lo guardado. */
  async obtenerVarias<Valor>(claves: readonly string[], destino: DestinoConfiguracion): Promise<Map<string, Valor>> {
    const definiciones = this.dependencias.catalogo.definiciones();
    const guardados = await this.dependencias.repositorio.listar(destino);
    return new Map(
      claves.map((clave) => {
        const definicion = definiciones.find((d) => d.clave === clave);
        if (!definicion) throw new Error(`La configuración "${clave}" no está declarada.`);
        return [
          clave,
          resolverValor(definicion, valoresPorNivel(clave, guardados, this.dependencias.instalacion)).valor as Valor,
        ];
      }),
    );
  }

  /** De qué nivel sale el valor efectivo; `predeterminado` si nadie lo eligió. */
  async origenDe(clave: string, destino: DestinoConfiguracion): Promise<OrigenValor> {
    const definicion = this.dependencias.catalogo.definiciones().find((d) => d.clave === clave);
    if (!definicion) throw new Error(`La configuración "${clave}" no está declarada.`);
    const guardados = await this.dependencias.repositorio.listar(destino);
    return resolverValor(definicion, valoresPorNivel(clave, guardados, this.dependencias.instalacion)).origen;
  }

  async listar({ destino, modulosActivos }: Alcance): Promise<VariableDto[]> {
    const guardados = await this.dependencias.repositorio.listar(destino);
    return this.dependencias.catalogo
      .definiciones(modulosActivos)
      .filter((definicion) => !definicion.enPreparacion)
      .map((definicion) =>
        this.aVariable(definicion, valoresPorNivel(definicion.clave, guardados, this.dependencias.instalacion)),
      );
  }

  /** Solo las variables públicas; viajan al navegador con la sesión. */
  async valoresPublicos({ destino, modulosActivos }: Alcance): Promise<Record<string, unknown>> {
    // Un requisito de módulos oculta la variable en Configuración, no su valor: el cliente recibe siempre el vigente.
    const deModuloActivo = (clave: string) => !modulosActivos || modulosActivos.has(clave.split('.', 1)[0] ?? '');
    const publicas = new Set(
      this.dependencias.catalogo
        .definiciones()
        .filter((definicion) => definicion.publica && deModuloActivo(definicion.clave))
        .map((definicion) => definicion.clave),
    );
    const variables = await this.listar({ destino });
    return Object.fromEntries(variables.filter((v) => publicas.has(v.clave)).map((v) => [v.clave, v.efectivo]));
  }

  private aVariable(definicion: DefinicionConfiguracion, valores: ValoresPorNivel): VariableDto {
    const { valor, origen } = resolverValor(definicion, valores);
    return {
      clave: definicion.clave,
      descripcion: definicion.descripcion,
      niveles: [...definicion.niveles],
      predeterminado: definicion.predeterminado,
      control: controlDeLaVariable(definicion),
      valores,
      efectivo: valor,
      origen,
      auditada: definicion.auditada === true,
      admiteBlanco: definicion.esquema.safeParse(null).success,
    };
  }
}
