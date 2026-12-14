import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { ValuacionDeCosecha } from '../../../dominio/datos-de-cosecha.js';
import { costoProvisional } from '../../../dominio/costo-provisional.js';
import { aDiezmilesimas } from '../../../dominio/dosis.js';
import { CosechaInvalida, PrecioDeReferenciaFaltante } from '../../../dominio/errores-de-cosechas.js';
import { escalar } from '../../../dominio/medicion-de-cosecha.js';
import { presupuestoPendiente } from '../../../dominio/presupuesto-pendiente.js';
import {
  repartirCostoConjunto,
  valorNetoEnCentavos,
  type ProductoParaRepartir,
} from '../../../dominio/reparto-conjunto.js';
import type { ConfiguracionDeCosechas, ConsultasParaCostear } from '../../puertos/cosechas.js';
import type { CosechaPreparada } from './preparar-cosecha.js';

/** Con qué valor entra la cosecha y cuánto cuesta cada renglón, en centavos. */
export interface CosechaCosteada {
  valuacion: ValuacionDeCosecha;
  costosCentavos: number[];
  subproductoImportante: boolean;
}

interface Entrada {
  operador: Operador;
  ciclo: Ciclo;
  fecha: string;
  preparada: CosechaPreparada;
}

/** Las cantidades, precios y costos de venta de los renglones, en enteros escalados, para el dominio. */
function productosParaRepartir(preparada: CosechaPreparada): ProductoParaRepartir[] {
  return preparada.productos.map((producto, indice) => ({
    papel: producto.papel,
    cantidad: preparada.medidas[indice]?.neta ?? 0n,
    precioMicro: producto.precioDeReferencia === null ? null : escalar(producto.precioDeReferencia, 6),
    costosDeVentaCentesimas: Number(escalar(producto.costosDeVentaEstimados ?? '0', 2)),
  }));
}

/** El costo provisional de lo que cuenta en la producción y su reparto entre los productos conjuntos (§3.6). */
export class CosteadorDeCosecha {
  constructor(private readonly puertos: { costos: ConsultasParaCostear; configuracion: ConfiguracionDeCosechas }) {}

  /**
   * Una plantación en formación entra a valor de referencia menos costos de venta (CU-P13 = a); lo demás, al costo
   * provisional del ciclo repartido por valor relativo (CU-P6 = a y CU-P10 = b).
   * @throws PrecioDeReferenciaFaltante si falta un precio que el reparto o la formación necesitan.
   * @throws CosechaInvalida si ningún producto cuenta en la producción del ciclo.
   */
  async costear(entrada: Entrada): Promise<CosechaCosteada> {
    const productos = productosParaRepartir(entrada.preparada);
    if (entrada.ciclo.clase === 'formacion') return this.deFormacion(productos);
    const total = await this.costoDeLoQueCuenta(entrada);
    const reparto = repartirCostoConjunto(productos, total);
    return {
      valuacion: 'costo',
      costosCentavos: reparto.costosCentavos,
      subproductoImportante: reparto.subproductoImportante,
    };
  }

  private deFormacion(productos: readonly ProductoParaRepartir[]): CosechaCosteada {
    const costosCentavos = productos.map((producto) => {
      if (producto.precioMicro === null)
        throw new PrecioDeReferenciaFaltante(
          'Una cosecha de formación necesita el precio de referencia de cada producto.',
        );
      return Number(valorNetoEnCentavos({ ...producto, precioMicro: producto.precioMicro }));
    });
    return { valuacion: 'valor_de_referencia', costosCentavos, subproductoImportante: false };
  }

  private async costoDeLoQueCuenta({ operador, ciclo, fecha, preparada }: Entrada): Promise<number> {
    const cantidad = preparada.productos.reduce(
      (suma, producto, i) => suma + (producto.cuentaEnProduccion ? (preparada.medidas[i]?.neta ?? 0n) : 0n),
      0n,
    );
    if (cantidad <= 0n) throw new CosechaInvalida('Al menos un producto debe contar en la producción del ciclo.');
    const [parametros, costos] = await Promise.all([
      this.puertos.configuracion.obtener(operador),
      this.puertos.costos.aLaFecha(ciclo.id.valor, fecha),
    ]);
    const produccion = ciclo.instantanea().produccionEsperada;
    return costoProvisional({
      modo: parametros.costoProvisional,
      saldoCentavos: costos.saldoCentavos,
      costoRealCentavos: costos.costoRealCentavos,
      presupuestoPendienteCentavos: presupuestoPendiente({
        totalCentavos: costos.presupuestoTotalCentavos,
        costoRealCentavos: costos.costoRealCentavos,
        posteriorCentavos: costos.presupuestoPosteriorCentavos,
      }),
      produccionEsperada: produccion === null ? null : aDiezmilesimas(produccion),
      cosechadoAntes: aDiezmilesimas(costos.cosechadoQueCuenta),
      cantidad,
    });
  }
}
