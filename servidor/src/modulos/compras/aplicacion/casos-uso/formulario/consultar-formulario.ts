import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ModulosActivosDeLaCuenta } from '../../../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import { loUltimoDeCadaCosa } from '../../../dominio/pedidos-anteriores.js';
import type { OpcionesDeOrdenDto, PedidoAnteriorDto } from '../../dto/formulario.dto.js';
import type { CatalogoDeCompras } from '../../puertos/catalogo-de-compras.js';
import type { ConsultasDeFormulario } from '../../puertos/consultas-de-formulario.js';
import type { MonedasDeLaOrden } from '../../puertos/vecinos.js';

export interface DependenciasDelFormulario {
  unidadDeTrabajo: UnidadDeTrabajo;
  formulario: ConsultasDeFormulario;
  catalogo: CatalogoDeCompras;
  monedas: MonedasDeLaOrden;
  modulosActivos: ModulosActivosDeLaCuenta;
}

const ALCANCE_DE_LOCALIDADES = 'empresas.localidades';

export class ObtenerOpcionesDeOrden {
  constructor(private readonly dependencias: DependenciasDelFormulario) {}

  ejecutar(operador: Operador): Promise<OpcionesDeOrdenDto> {
    const { unidadDeTrabajo, formulario, modulosActivos, monedas } = this.dependencias;
    return unidadDeTrabajo.consultar(operador, async () => {
      const conBodega = (await modulosActivos.activosPara(operador.cuentaId)).has('inventarios');
      return {
        conBodega,
        proveedores: await formulario.proveedoresActivos(),
        conceptos: await formulario.conceptosActivos(),
        productos: conBodega ? await formulario.productosActivos() : [],
        ...(await this.centroDeCosto(operador)),
        monedas: await monedas.disponibles(operador),
        combustibles: await formulario.combustiblesActivos(),
      };
    });
  }

  private async centroDeCosto(operador: Operador) {
    const { formulario, catalogo } = this.dependencias;
    const alcanzaTodas = !!operador.recursosAlcanceTotal?.includes(ALCANCE_DE_LOCALIDADES);
    return {
      localidades: await formulario.localidadesVisibles(),
      departamentos: await formulario.departamentos(),
      localidadObligatoria: !alcanzaTodas && (await catalogo.empresaUsaLocalidades()),
    };
  }
}

export class ListarPedidosAnteriores {
  constructor(private readonly dependencias: DependenciasDelFormulario) {}

  ejecutar(operador: Operador, proveedorId: string): Promise<PedidoAnteriorDto[]> {
    const { unidadDeTrabajo, formulario } = this.dependencias;
    return unidadDeTrabajo.consultar(operador, async () => loUltimoDeCadaCosa(await formulario.pedidosA(proveedorId)));
  }
}
