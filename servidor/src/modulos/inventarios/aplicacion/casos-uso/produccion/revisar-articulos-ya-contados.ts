import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { ArticuloYaContado } from '../../../dominio/errores-de-conteo.js';
import type { ConteosDeArticulos } from '../../puertos/conteos-de-articulos.js';

type Orden = OrdenesEntreModulos['inventarios.revisar_articulos_ya_contados'];
type Datos = Orden['datos'];

/**
 * La orden `inventarios.revisar_articulos_ya_contados` (D2 §7): lo que ya se contó no se corrige ni se anula, porque la
 * misma diferencia se ajustaría dos veces o se escondería un faltante.
 */
export class RevisarArticulosYaContados {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; conteos: ConteosDeArticulos }) {}

  /** @throws ArticuloYaContado si algún artículo está en un conteo en curso o se contó después del lote. */
  ejecutar(operador: Operador, datos: Datos): Promise<Orden['respuesta']> {
    const { unidadDeTrabajo, conteos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // Los candados van antes de leer los conteos, en consultas nuevas: ven lo que confirmó quien los tenía.
      if (datos.bloquear) await conteos.bloquearTodasLasBodegas();
      const porArticulo = await unoPorUno(datos.articulos, (articulo) => this.deUno(datos, articulo));
      const entradas = datos.entradasConCambioDeCosto ?? [];
      return {
        articulosYaFacturados: entradas.length ? await conteos.facturadosDespuesDe(entradas) : [],
        conteosAnulados: porArticulo.flatMap((uno) => uno.anulados),
        articulosConAjustes: porArticulo.flatMap((uno) => (uno.conAjustes ? [uno.articuloId] : [])),
      };
    });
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
