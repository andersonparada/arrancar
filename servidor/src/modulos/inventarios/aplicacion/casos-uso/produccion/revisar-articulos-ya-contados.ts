import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { ArticuloYaContado, ContadoEnOtraBodega } from '../../../dominio/errores-de-conteo.js';
import type { ConteosDeArticulos } from '../../puertos/conteos-de-articulos.js';

type Orden = OrdenesEntreModulos['inventarios.revisar_articulos_ya_contados'];
type Datos = Orden['datos'];

const RECURSO_DE_BODEGAS = 'inventarios.bodegas';

/**
 * La orden `inventarios.revisar_articulos_ya_contados` (D2 §7): lo que ya se contó no se corrige ni se anula, porque la
 * misma diferencia se ajustaría dos veces o se escondería un faltante.
 */
export class RevisarArticulosYaContados {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; conteos: ConteosDeArticulos }) {}

  /**
   * `bloquear` (al aprobar y al anular) toma los candados y mira en todas las bodegas, también en las que quien lo hace no
   * ve (O1, O3). Al pedir y al mirar la ficha solo se mira lo que ve, sin revelarle nada de otras.
   * @throws ArticuloYaContado, ContadoEnOtraBodega.
   */
  ejecutar(operador: Operador, datos: Datos): Promise<Orden['respuesta']> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      datos.bloquear ? this.revisarEnTodas(operador, datos) : this.revisar(datos),
    );
  }

  private async revisarEnTodas(operador: Operador, datos: Datos): Promise<Orden['respuesta']> {
    const { conteos } = this.dependencias;
    // Los candados van antes de leer los conteos, en consultas nuevas: ven lo que confirmó quien los tenía.
    await this.viendoTodas(operador, () => conteos.bloquearTodasLasBodegas());
    const visto = await this.revisar(datos);
    if (operador.recursosAlcanceTotal?.includes(RECURSO_DE_BODEGAS)) return visto;
    await this.viendoTodas(operador, () => this.revisar(datos)).catch((error: unknown) => {
      throw error instanceof ArticuloYaContado ? new ContadoEnOtraBodega() : error;
    });
    return visto;
  }

  /** Lo que se lee y bloquea aquí abarca todas las bodegas de la empresa; no sale de esta comprobación. */
  private viendoTodas<Resultado>(operador: Operador, trabajo: () => Promise<Resultado>): Promise<Resultado> {
    const alcance = operador.recursosAlcanceTotal ?? [];
    if (alcance.includes(RECURSO_DE_BODEGAS)) return trabajo();
    const contexto = { ...operador, recursosAlcanceTotal: [...alcance, RECURSO_DE_BODEGAS] };
    return this.dependencias.unidadDeTrabajo.ejecutarEnOtraCuenta(contexto, trabajo);
  }

  private async revisar(datos: Datos): Promise<Orden['respuesta']> {
    const { conteos } = this.dependencias;
    const porArticulo = await unoPorUno(datos.articulos, (articulo) => this.deUno(datos, articulo));
    const entradas = datos.entradasConCambioDeCosto ?? [];
    return {
      articulosYaFacturados: entradas.length ? await conteos.facturadosDespuesDe(entradas) : [],
      conteosAnulados: porArticulo.flatMap((uno) => uno.anulados),
      articulosConAjustes: porArticulo.flatMap((uno) => (uno.conAjustes ? [uno.articuloId] : [])),
    };
  }

  private async deUno(datos: Datos, { articuloId, sentido }: Datos['articulos'][number]) {
    const { conteos } = this.dependencias;
    const conteo = await conteos.conteoQueImpide(datos, articuloId);
    if (conteo) throw new ArticuloYaContado(conteo);
    return {
      articuloId,
      anulados: await conteos.anuladosConCantidades(datos, articuloId),
      conAjustes: sentido !== 0 && (await conteos.tieneAjustes(datos, articuloId, sentido)),
    };
  }
}
