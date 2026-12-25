import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { ValuacionDeCosecha } from '../../../dominio/datos-de-cosecha.js';
import { costoProvisional } from '../../../dominio/costo-provisional.js';
import { clasesDeRenglones, equivalentesDelPrincipal } from '../../../dominio/equivalentes-de-cosecha.js';
import { PrecioDeReferenciaFaltante } from '../../../dominio/errores-de-cosechas.js';
import { ProduccionEsperadaFaltante } from '../../../dominio/errores-de-producciones-esperadas.js';
import type { ProduccionEnEquivalentes } from '../../../dominio/produccion-en-equivalentes.js';
import { escalar } from '../../../dominio/medicion-de-cosecha.js';
import { esCalidad } from '../../../dominio/productos-de-cultivo.js';
import { presupuestoPendiente } from '../../../dominio/presupuesto-pendiente.js';
import {
  repartirCostoConjunto,
  valorNetoEnCentavos,
  type ProductoParaRepartir,
} from '../../../dominio/reparto-conjunto.js';
import {
  costeaPorEquivalentes,
  exigirLoQueLlegaAparte,
  sinValorSiCorresponde,
  valorNetoDe,
} from './lo-que-llega-aparte.js';
import { costearTrasElCierre } from './costear-tras-el-cierre.js';
import { produccionDelCiclo } from './produccion-del-ciclo.js';
import type { TrasElCierre } from './tras-el-cierre.js';
import type { ConsultasParaCostear, CostosParaCosechar, ParametrosDeCosecha } from '../../puertos/cosechas.js';
import type { CosechaPreparada } from './preparar-cosecha.js';
import { subproductoEsImportante } from './subproducto-importante.js';

/** Con qué valor entra la cosecha, cuánto cuesta cada renglón (en centavos) y los avisos que dejó el costeo. */
export interface CosechaCosteada {
  valuacion: ValuacionDeCosecha;
  costosCentavos: number[];
  subproductoImportante: boolean;
  /** Un subproducto entró por menos de su valor neto porque el saldo del ciclo no alcanzó. */
  subproductoSinSaldo: boolean;
  /** El principal y los coproductos no absorbieron todo el costo por sus topes de valor neto: queda en el saldo del ciclo. */
  costoSinAbsorber: boolean;
  /** El ciclo no tiene la producción esperada del principal y el costo cayó al acumulado a la fecha. */
  sinProduccionEsperada: boolean;
  /** El cultivo tiene coproductos y el ciclo no anotó la producción esperada de alguno. */
  coproductoSinProduccionEsperada: boolean;
  /** Hay producción esperada pero no presupuesto: el corte se llevó el costo acumulado. */
  sinPresupuesto: boolean;
}

interface Entrada {
  operador: Operador;
  ciclo: Ciclo;
  fecha: string;
  preparada: CosechaPreparada;
  /** Los parámetros con que se costea: la configuración copiada en el ciclo y los vigentes. */
  parametros: ParametrosDeCosecha;
  /** Si el ciclo está cerrado, cómo entra el subproducto; nulo con el ciclo abierto. */
  trasCierre: TrasElCierre | null;
}

interface Contexto {
  entrada: Entrada;
  productos: ProductoParaRepartir[];
  parametros: ParametrosDeCosecha;
  costos: CostosParaCosechar;
  /** La producción del ciclo en equivalentes; nula si el costo de esta cosecha no sale por equivalentes. */
  produccion: ProduccionEnEquivalentes | null;
}

/**
 * Las cantidades, precios y costos de venta de los renglones, en enteros escalados, para el dominio. Una calidad (coproducto
 * que cuenta en la producción) se trata como el principal: se suma con él y el costo se reparte por valor relativo (§22.4).
 */
function productosParaRepartir(preparada: CosechaPreparada): ProductoParaRepartir[] {
  return preparada.productos.map((producto, indice) => ({
    papel: esCalidad(producto) ? 'principal' : producto.papel,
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
  constructor(private readonly puertos: { costos: ConsultasParaCostear }) {}

  /**
   * Una plantación en formación entra a valor de referencia menos costos de venta (CU-P13 = a); lo demás, al costo
   * provisional del ciclo en equivalentes del principal y repartido por valor relativo (CU-P6 = a y CU-P10 = b).
   * @throws PrecioDeReferenciaFaltante si falta un precio que el reparto o la formación necesitan.
   * @throws CoproductoSinPrincipalRechazado o SubproductoSoloRechazado si la empresa no acepta lo que llega aparte.
   */
  async costear(entrada: Entrada): Promise<CosechaCosteada> {
    const productos = productosParaRepartir(entrada.preparada);
    const { ciclo, fecha, parametros, trasCierre } = entrada;
    if (trasCierre) return this.deCicloCerrado({ entrada, productos, trasCierre });
    if (ciclo.clase === 'formacion') return this.deFormacion(productos);
    const costos = await this.puertos.costos.aLaFecha(ciclo.id.valor, fecha);
    exigirLoQueLlegaAparte({ productos, parametros });
    const produccion = await this.produccion({ entrada, productos, parametros, costos });
    const faltas = faltasDeProduccionEsperada(parametros, produccion);
    const importante = await this.subproductoImportante({ entrada, productos, parametros });
    const aRepartir = sinValorSiCorresponde({ productos, parametros, importante });
    const contexto = { entrada, productos: aRepartir, parametros, costos, produccion };
    const reparto = repartirCostoConjunto(aRepartir, this.totalAAbsorber(contexto));
    return {
      valuacion: 'costo',
      costosCentavos: reparto.costosCentavos,
      subproductoImportante: importante,
      subproductoSinSaldo: reparto.subproductoRecortado,
      costoSinAbsorber: parametros.avisarCostoSinAbsorber && reparto.sinAbsorberCentavos > 0,
      ...faltas,
      sinPresupuesto: faltaElPresupuesto(contexto),
    };
  }

  /** Un subproducto con el ciclo cerrado: costo cero u otros ingresos, sin tocar el costo del ciclo. */
  private async deCicloCerrado(origen: {
    entrada: Entrada;
    productos: ProductoParaRepartir[];
    trasCierre: TrasElCierre;
  }): Promise<CosechaCosteada> {
    const { entrada, productos, trasCierre } = origen;
    const importante = await this.subproductoImportante({ entrada, productos, parametros: entrada.parametros });
    return costearTrasElCierre({
      productos,
      trasCierre,
      importante,
      umbral: entrada.parametros.umbralSubproductoImportante,
    });
  }

  /** La producción del ciclo en equivalentes, si esta cosecha se costea por ellos. */
  private async produccion(contexto: Omit<Contexto, 'produccion'>): Promise<ProduccionEnEquivalentes | null> {
    const { entrada, productos, parametros, costos } = contexto;
    if (!costeaPorEquivalentes({ productos, parametros })) return null;
    const { ciclo, preparada } = entrada;
    return produccionDelCiclo({
      ciclo,
      principal: preparada.principal,
      coproductos: preparada.coproductos,
      cosechadoDelPrincipal: costos.cosechadoQueCuenta,
      delCiclo: await this.puertos.costos.coproductosDelCiclo(ciclo.id.valor),
    });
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
      costoSinAbsorber: false,
      sinProduccionEsperada: false,
      coproductoSinProduccionEsperada: false,
      sinPresupuesto: false,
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

  private costoDeLosEquivalentes({ entrada, productos, parametros, costos, produccion }: Contexto): number {
    const precioDelPrincipal = entrada.preparada.principal?.precioDeReferencia ?? null;
    return costoProvisional({
      modo: parametros.costoProvisional,
      saldoCentavos: costos.saldoCentavos,
      costoRealCentavos: costos.costoRealCentavos,
      presupuestoPendienteCentavos: pendienteDelPresupuesto(costos),
      produccionEsperada: produccion?.esperada ?? null,
      cosechadoAntes: produccion?.cosechada ?? 0n,
      cantidad: equivalentesDelPrincipal(
        productos,
        precioDelPrincipal === null ? null : escalar(precioDelPrincipal, 6),
      ),
    });
  }

  /** El aviso se mide contra el valor acumulado del ciclo, no contra la cosecha suelta (respuesta del 2026-12-14). */
  private async subproductoImportante({
    entrada,
    productos,
    parametros,
  }: Pick<Contexto, 'entrada' | 'productos' | 'parametros'>): Promise<boolean> {
    if (!productos.some((producto) => producto.papel === 'subproducto')) return false;
    const acumulado = await this.puertos.costos.valorCosechado(entrada.ciclo.id.valor);
    return subproductoEsImportante({ productos, acumulado, umbralPorCiento: parametros.umbralSubproductoImportante });
  }
}

const pendienteDelPresupuesto = (costos: CostosParaCosechar) =>
  presupuestoPendiente({
    totalCentavos: costos.presupuestoTotalCentavos,
    costoRealCentavos: costos.costoRealCentavos,
    posteriorCentavos: costos.presupuestoPosteriorCentavos,
  });

/**
 * El costo se iba a estimar, pero sin presupuesto cayó al acumulado (también se anota si falta además la producción
 * esperada). No avisa si todavía no hay costo ni si lo cosechado ya alcanzó lo esperado: el presupuesto no cambiaría la cifra.
 */
function faltaElPresupuesto({ parametros, produccion, costos }: Contexto): boolean {
  const esperada = produccion?.esperada ?? null;
  if (parametros.costoProvisional !== 'estimado' || produccion === null) return false;
  if (costos.costoRealCentavos <= 0 || (esperada !== null && produccion.cosechada >= esperada)) return false;
  return pendienteDelPresupuesto(costos) === null;
}

/**
 * Qué producción esperada falta cuando el costo se calcula con ella (modo `estimado`); con `bloquear` la cosecha no se acepta.
 * @throws ProduccionEsperadaFaltante si falta y la empresa pidió bloquear.
 */
function faltasDeProduccionEsperada(
  parametros: ParametrosDeCosecha,
  produccion: ProduccionEnEquivalentes | null,
): Pick<CosechaCosteada, 'sinProduccionEsperada' | 'coproductoSinProduccionEsperada'> {
  const usa = produccion !== null && parametros.costoProvisional === 'estimado';
  const faltas = {
    sinProduccionEsperada: usa && produccion.faltaLaDelPrincipal,
    coproductoSinProduccionEsperada: usa && produccion.faltaLaDeUnCoproducto,
  };
  if (
    (faltas.sinProduccionEsperada || faltas.coproductoSinProduccionEsperada) &&
    parametros.sinProduccionEsperada === 'bloquear'
  )
    throw new ProduccionEsperadaFaltante();
  return faltas;
}
