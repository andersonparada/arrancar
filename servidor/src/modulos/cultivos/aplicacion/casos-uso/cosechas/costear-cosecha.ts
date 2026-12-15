import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { ValuacionDeCosecha } from '../../../dominio/datos-de-cosecha.js';
import { costoProvisional } from '../../../dominio/costo-provisional.js';
import { aDiezmilesimas } from '../../../dominio/dosis.js';
import { clasesDeRenglones, equivalentesDelPrincipal } from '../../../dominio/equivalentes-de-cosecha.js';
import {
  CoproductoSinPrincipalRechazado,
  PrecioDeReferenciaFaltante,
  SubproductoSoloRechazado,
} from '../../../dominio/errores-de-cosechas.js';
import { escalar } from '../../../dominio/medicion-de-cosecha.js';
import { presupuestoPendiente } from '../../../dominio/presupuesto-pendiente.js';
import {
  repartirCostoConjunto,
  valorNetoEnCentavos,
  type ProductoParaRepartir,
} from '../../../dominio/reparto-conjunto.js';
import type {
  ConfiguracionDeCosechas,
  ConsultasParaCostear,
  CostosParaCosechar,
  ParametrosDeCosecha,
} from '../../puertos/cosechas.js';
import type { CosechaPreparada } from './preparar-cosecha.js';
import { subproductoEsImportante } from './subproducto-importante.js';

/** Con qué valor entra la cosecha, cuánto cuesta cada renglón (en centavos) y los avisos que dejó el costeo. */
export interface CosechaCosteada {
  valuacion: ValuacionDeCosecha;
  costosCentavos: number[];
  subproductoImportante: boolean;
  /** Un subproducto entró por menos de su valor neto porque el saldo del ciclo no alcanzó. */
  subproductoSinSaldo: boolean;
}

interface Entrada {
  operador: Operador;
  ciclo: Ciclo;
  fecha: string;
  preparada: CosechaPreparada;
}

interface Contexto {
  entrada: Entrada;
  productos: ProductoParaRepartir[];
  parametros: ParametrosDeCosecha;
  costos: CostosParaCosechar;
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

/**
 * El costo de una cosecha lo deciden el papel de cada renglón y la configuración de lo que llega aparte (§3.6 y la
 * respuesta del 2026-12-14): el principal y sus coproductos, por equivalentes del principal; el subproducto, a su valor neto.
 */
export class CosteadorDeCosecha {
  constructor(private readonly puertos: { costos: ConsultasParaCostear; configuracion: ConfiguracionDeCosechas }) {}

  /**
   * Una plantación en formación entra a valor de referencia menos costos de venta (CU-P13 = a); lo demás, al costo
   * provisional del ciclo en equivalentes del principal y repartido por valor relativo (CU-P6 = a y CU-P10 = b).
   * @throws PrecioDeReferenciaFaltante si falta un precio que el reparto o la formación necesitan.
   * @throws CoproductoSinPrincipalRechazado o SubproductoSoloRechazado si la empresa no acepta lo que llega aparte.
   */
  async costear(entrada: Entrada): Promise<CosechaCosteada> {
    const productos = productosParaRepartir(entrada.preparada);
    if (entrada.ciclo.clase === 'formacion') return this.deFormacion(productos);
    const { operador, ciclo, fecha } = entrada;
    const [parametros, costos] = await Promise.all([
      this.puertos.configuracion.obtener(operador),
      this.puertos.costos.aLaFecha(ciclo.id.valor, fecha),
    ]);
    const contexto = { entrada, productos, parametros, costos };
    exigirLoQueLlegaAparte(contexto);
    const aRepartir = sinValorSiCorresponde(contexto);
    const reparto = repartirCostoConjunto(aRepartir, this.totalAAbsorber({ ...contexto, productos: aRepartir }));
    return {
      valuacion: 'costo',
      costosCentavos: reparto.costosCentavos,
      subproductoImportante: await this.subproductoImportante(contexto),
      subproductoSinSaldo: reparto.subproductoRecortado,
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
    return {
      valuacion: 'valor_de_referencia',
      costosCentavos,
      subproductoImportante: false,
      subproductoSinSaldo: false,
    };
  }

  /** Lo que sale del ciclo para el principal y los coproductos; los subproductos lo rebajan después (§3.6, punto 3). */
  private totalAAbsorber(contexto: Contexto): number {
    const { productos, parametros, costos } = contexto;
    const clases = clasesDeRenglones(productos);
    const saldo = Math.max(costos.saldoCentavos, 0);
    if (clases.principales === 0 && clases.coproductos === 0) return saldo;
    if (clases.principales === 0 && parametros.coproductoAparte === 'valor_neto')
      return Math.min(valorNetoDe(productos), saldo);
    return this.costoDeLosEquivalentes(contexto);
  }

  private costoDeLosEquivalentes({ entrada, productos, parametros, costos }: Contexto): number {
    const precioDelPrincipal = entrada.preparada.principal?.precioDeReferencia ?? null;
    const produccion = entrada.ciclo.instantanea().produccionEsperada;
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
      cantidad: equivalentesDelPrincipal(
        productos,
        precioDelPrincipal === null ? null : escalar(precioDelPrincipal, 6),
      ),
    });
  }

  /** El aviso se mide contra el valor acumulado del ciclo, no contra la cosecha suelta (respuesta del 2026-12-14). */
  private async subproductoImportante({ entrada, productos, parametros }: Contexto): Promise<boolean> {
    if (!productos.some((producto) => producto.papel === 'subproducto')) return false;
    const acumulado = await this.puertos.costos.valorCosechado(entrada.ciclo.id.valor);
    return subproductoEsImportante({ productos, acumulado, umbralPorCiento: parametros.umbralSubproductoImportante });
  }
}

/** Valor neto de venta de todos los renglones, en centavos. */
function valorNetoDe(productos: readonly ProductoParaRepartir[]): number {
  return productos.reduce(
    (suma, producto) => suma + Number(valorNetoEnCentavos({ ...producto, precioMicro: producto.precioMicro ?? 0n })),
    0,
  );
}

/** Un coproducto sin el principal o un subproducto solo se rechazan si la empresa así lo configuró. */
function exigirLoQueLlegaAparte({ productos, parametros }: Contexto): void {
  const clases = clasesDeRenglones(productos);
  if (clases.principales > 0) return;
  if (clases.coproductos > 0 && parametros.coproductoAparte === 'rechazar') throw new CoproductoSinPrincipalRechazado();
  if (clases.coproductos === 0 && parametros.subproductoAparte === 'rechazar') throw new SubproductoSoloRechazado();
}

/** Con `sin_valor`, el subproducto solo entra a costo cero: su precio se toma como cero al repartir. */
function sinValorSiCorresponde({ productos, parametros }: Contexto): ProductoParaRepartir[] {
  const clases = clasesDeRenglones(productos);
  const soloSubproductos = clases.principales === 0 && clases.coproductos === 0;
  if (!soloSubproductos || parametros.subproductoAparte !== 'sin_valor') return productos;
  return productos.map((producto) => ({ ...producto, precioMicro: 0n }));
}
