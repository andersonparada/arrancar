import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { exigirFechaDeCosecha, MAXIMO_DE_RENGLONES_DE_COSECHA } from '../../../dominio/datos-de-cosecha.js';
import {
  CosechaAntesDeLaCarencia,
  CosechaInvalida,
  ProductoDeOtroDestino,
  ProductoNoEsDelCultivo,
} from '../../../dominio/errores-de-cosechas.js';
import { medirProducto, toneladasDeVolumen, type MedidaDeProducto } from '../../../dominio/medicion-de-cosecha.js';
import type { SolicitudDeCosecha, SolicitudDeProductoCosechado } from '../../dto/cosecha.dto.js';
import { parcelaDeLaCosecha, type PedirParcela } from '../../../dominio/parcela-de-la-cosecha.js';
import type { ProductoParaCosechar, ReferenciasDeCosechas } from '../../puertos/cosechas.js';
import type { FechaDeInicioDeLaEmpresa } from '../../puertos/labores.js';

/** Lo ya comprobado de una solicitud: de cada renglón, su producto del cultivo y lo que entra (y lo medido, si hubo merma). */
export interface CosechaPreparada {
  productos: ProductoParaCosechar[];
  /** El producto principal del cultivo para el destino del ciclo (su precio mide a los coproductos). */
  principal: ProductoParaCosechar | null;
  /** Los coproductos del cultivo que salen en el destino del ciclo, se coseche o no uno en esta cosecha. */
  coproductos: ProductoParaCosechar[];
  medidas: MedidaDeProducto[];
  /** La parcela que queda anotada (nula: no se sabe o no se pide). */
  parcelaId: string | null;
  carenciaHasta: string | null;
  avisoDeCarencia: boolean;
}

interface Entrada {
  operador: Operador;
  ciclo: Ciclo;
  solicitud: SolicitudDeCosecha;
  hoy: string;
  bloquearPorCarencia: boolean;
  pedirParcela: PedirParcela;
}

/** El principal del cultivo que sale en el destino del ciclo: el de su destino o el que no tiene destino. */
function principalDelDestino(ciclo: Ciclo, delCultivo: readonly ProductoParaCosechar[]): ProductoParaCosechar | null {
  const { destinoId } = ciclo.instantanea();
  const principales = delCultivo.filter((producto) => producto.papel === 'principal');
  return (
    principales.find((producto) => producto.destinoId === destinoId && destinoId !== null) ??
    principales.find((producto) => producto.destinoId === null) ??
    null
  );
}

/**
 * Los coproductos del cultivo que salen en el destino del ciclo (sin destino o del destino del ciclo) y llevan producción
 * esperada propia: las calidades no, porque su esperada va en la del ciclo con el principal (§22.4).
 */
function coproductosDelDestino(ciclo: Ciclo, delCultivo: readonly ProductoParaCosechar[]): ProductoParaCosechar[] {
  const { destinoId } = ciclo.instantanea();
  return delCultivo.filter(
    (producto) =>
      producto.papel === 'coproducto' &&
      !producto.cuentaEnProduccion &&
      (producto.destinoId === null || producto.destinoId === destinoId),
  );
}

/** Comprueba lo que una cosecha pide de otros registros antes de meter nada a la bodega (§6.4 y §6.5). */
export class PreparadorDeCosecha {
  constructor(
    private readonly puertos: { referencias: ReferenciasDeCosechas; fechaDeInicio: FechaDeInicioDeLaEmpresa },
  ) {}

  /**
   * @throws FechaDeCosechaInvalida si la fecha es futura, inexistente o anterior al inicio de la empresa.
   * @throws ProductoNoEsDelCultivo o ProductoDeOtroDestino si un artículo no es de los que da el ciclo.
   * @throws CosechaInvalida si la forma de lo medido no cumple las reglas o la parcela no es del ciclo.
   * @throws CosechaAntesDeLaCarencia si la empresa pidió bloquear la cosecha antes de la carencia.
   */
  async preparar(entrada: Entrada): Promise<CosechaPreparada> {
    const { operador, ciclo, solicitud, hoy, bloquearPorCarencia } = entrada;
    exigirFechaDeCosecha(solicitud.fecha, { hoy, inicio: await this.puertos.fechaDeInicio.obtener(operador) });
    if (solicitud.renglones.length === 0) throw new CosechaInvalida('Escriba al menos un producto.');
    if (solicitud.renglones.length > MAXIMO_DE_RENGLONES_DE_COSECHA)
      throw new CosechaInvalida(`Una cosecha lleva hasta ${MAXIMO_DE_RENGLONES_DE_COSECHA} productos.`);
    const parcelaId = parcelaDeLaCosecha({
      pedir: entrada.pedirParcela,
      parcelaId: solicitud.parcelaId,
      parcelasDelCiclo: ciclo.instantanea().parcelas.map((parcela) => parcela.parcelaId),
    });
    const delCultivo = await this.puertos.referencias.productosDelCultivo(ciclo.instantanea().cultivoId);
    const productos = this.productosDe({ ciclo, solicitud, delCultivo });
    const principal = principalDelDestino(ciclo, delCultivo);
    const coproductos = coproductosDelDestino(ciclo, delCultivo);
    const medidas = await this.medir(solicitud.renglones);
    const carenciaHasta = await this.puertos.referencias.carenciaDelCiclo(ciclo.id.valor);
    const antes = carenciaHasta !== null && solicitud.fecha < carenciaHasta;
    if (antes && bloquearPorCarencia) throw new CosechaAntesDeLaCarencia(carenciaHasta);
    return { productos, principal, coproductos, medidas, parcelaId, carenciaHasta, avisoDeCarencia: antes };
  }

  /** El producto de cada renglón: del cultivo del ciclo, y sin destino o del destino del ciclo (§22.3). */
  private productosDe(origen: {
    ciclo: Ciclo;
    solicitud: SolicitudDeCosecha;
    delCultivo: readonly ProductoParaCosechar[];
  }): ProductoParaCosechar[] {
    const { ciclo, solicitud, delCultivo } = origen;
    const { destinoId } = ciclo.instantanea();
    return solicitud.renglones.map(({ articuloId }) => {
      const candidatos = delCultivo.filter((producto) => producto.articuloId === articuloId);
      if (candidatos.length === 0) throw new ProductoNoEsDelCultivo();
      const producto = candidatos.find(
        (candidato) => candidato.destinoId === null || candidato.destinoId === destinoId,
      );
      if (!producto) throw new ProductoDeOtroDestino();
      return producto;
    });
  }

  private medir(renglones: readonly SolicitudDeProductoCosechado[]): Promise<MedidaDeProducto[]> {
    return Promise.all(renglones.map((renglon) => this.medirRenglon(renglon)));
  }

  /** Por volumen se calcula lo medido; en los demás métodos hay que escribirlo. */
  private async medirRenglon(renglon: SolicitudDeProductoCosechado): Promise<MedidaDeProducto> {
    const { metodoDeMedicion, volumenM3, densidadTM3, cantidad, mermaNormalPct, articuloId } = renglon;
    if (metodoDeMedicion !== 'volumen') {
      if (cantidad === null) throw new CosechaInvalida('Escriba la cantidad cosechada de cada producto.');
      return medirProducto(cantidad, mermaNormalPct);
    }
    if (volumenM3 === null || densidadTM3 === null)
      throw new CosechaInvalida('Medir por volumen pide el volumen y la densidad.');
    const enBase = await this.puertos.referencias.toneladasABase(
      articuloId,
      toneladasDeVolumen(volumenM3, densidadTM3),
    );
    return medirProducto(enBase, mermaNormalPct);
  }
}
