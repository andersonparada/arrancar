import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { ConfiguracionDeParcelas } from '../../puertos/configuracion-y-avisos.js';
import type { CatalogosDeContratosDto } from '../../dto/catalogos.dto.js';
import type { ConsultasDeCatalogos } from '../../puertos/consultas-de-catalogos.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasDeCatalogos;
  configuracion: Pick<ConfiguracionDeParcelas, 'pedirArticuloEnContratos'>;
  modulosActivos: ModulosActivosDeLaCuenta;
}

/** Las localidades, los terceros de la cuenta y las parcelas activas, para registrar o editar un contrato de tenencia. */
export class ObtenerCatalogosDeContratos {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador): Promise<CatalogosDeContratosDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => ({
      localidades: await consultas.localidades(),
      contrapartes: await consultas.contrapartes(),
      parcelas: await consultas.parcelasActivas(),
      ...(await this.deInventarios(operador)),
    }));
  }

  /** Los artículos y las unidades activos; vacíos con Inventarios apagado o si la empresa no los pide. */
  private async deInventarios(operador: Operador): Promise<Pick<CatalogosDeContratosDto, 'articulos' | 'unidades'>> {
    const { consultas, configuracion, modulosActivos } = this.dependencias;
    const activo = (await modulosActivos.activosPara(operador.cuentaId)).has('inventarios');
    if (!activo || (await configuracion.pedirArticuloEnContratos(operador)) === 'no_pedir')
      return { articulos: [], unidades: [] };
    return { articulos: await consultas.articulos(), unidades: await consultas.unidades() };
  }
}
