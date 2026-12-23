import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import type { CuentaParaAjustar } from '../../../dominio/ajuste-de-renta-al-cerrar.js';
import type { HechosDeLaRenta } from '../../../dominio/avisos-de-renta-al-cerrar.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { CosechaDelDia } from '../../../dominio/cosechas-por-contrato.js';
import type { PoliticaDeRenta } from '../../../dominio/politica-de-renta.js';
import { cuentaDeRentaEnPorcentaje, type CuentaConDiferencia } from '../../../dominio/reglas-de-renta-al-cerrar.js';
import type { AvisoDeCierre } from '../../dto/cierre.dto.js';
import type { ParcelasVisibles } from '../../puertos/siembras.js';
import { CosechadoParaElContrato } from './cosechado-para-el-contrato.js';
import { cosechasPorArticulo, ultimaCosecha } from './cosechas-por-articulo.js';
import { ProductoDeLaRentaAlCerrar, type ProductoDeLaCuenta } from './producto-de-la-cuenta.js';
import { resumenDe, valoresDe } from './resumen-de-renta-del-contrato.js';
import type {
  ConfiguracionDeRenta,
  ContratosDeRenta,
  CosechadoParaRenta,
  DevengoDeRenta,
  ProductoDelCultivo,
  RentasDelCiclo,
} from '../../puertos/renta-en-especie.js';

export interface DependenciasDelRevisorDeRenta {
  rentas: RentasDelCiclo;
  contratos: ContratosDeRenta;
  cosechado: CosechadoParaRenta;
  politica: ConfiguracionDeRenta;
  /** Para nombrar la parcela en los avisos; sin ella se usa su identificador. */
  parcelas?: ParcelasVisibles;
}

/** Cómo va la renta en porcentaje de un ciclo contra lo que se cosechó de verdad. */
export interface CuentasDeRentaDelCiclo {
  /** Todos los contratos en porcentaje del ciclo (con devengos o sin ellos), con lo que hace falta para ajustarlos. */
  cuentas: CuentaParaAjustar[];
  /** Contratos cuya renta pasa del % de la cosecha. */
  excesos: Array<CuentaConDiferencia & { numeroDeContrato: number; devengos: DevengoDeRenta[] }>;
  /** Contratos con renta devengada por debajo del % de la cosecha. */
  faltantes: CuentaConDiferencia[];
  /** Lo que hay que decir de cada contrato, en el orden de `cuentas`. */
  hechos: HechosDeLaRenta[];
  /** Con `a_la_cosecha` el tope contra la cosecha es duro en todo momento; con `estimado_mensual_con_ajuste` se ajusta al cerrar. */
  topeDuro: boolean;
  /** Las cosechas que cayeron fuera de todo contrato y se cargaron al último que venció. */
  avisos: AvisoDeCierre[];
  politica: PoliticaDeRenta;
}

/**
 * Compara, contrato por contrato, la renta en porcentaje devengada en el ciclo con el % del contrato por lo cosechado en
 * sus parcelas dentro de su vigencia (`diseno-cultivos.md` §5.11 y las respuestas del 2026-12-15). Entran los contratos
 * de las parcelas del ciclo que rigieron algún día de su vida (de la siembra a la última cosecha), hayan vencido o no y
 * tengan devengos o no; sin cosecha dentro de su vigencia el tope es cero.
 */
export class RevisorDeRentaDelCierre {
  private readonly producto: ProductoDeLaRentaAlCerrar;
  private readonly cosechado: CosechadoParaElContrato;

  constructor(private readonly dependencias: DependenciasDelRevisorDeRenta) {
    this.producto = new ProductoDeLaRentaAlCerrar(dependencias.rentas);
    this.cosechado = new CosechadoParaElContrato(dependencias.parcelas);
  }

  async revisar(operador: Operador, entrada: { ciclo: Ciclo; fecha: string }): Promise<CuentasDeRentaDelCiclo> {
    const politica = await this.dependencias.politica.politica(operador);
    const resultado: CuentasDeRentaDelCiclo = {
      ...{ cuentas: [], excesos: [], faltantes: [], hechos: [], avisos: [], politica },
      topeDuro: politica.porcentaje === 'a_la_cosecha',
    };
    const ciclo = await this.loCosechado(entrada.ciclo);
    const contratos = await this.contratosDelCiclo(operador, { ...entrada, cosechas: ciclo.cosechas });
    for (const contrato of contratos) {
      const cuenta = await this.cuentaDe(operador, { ...entrada, ...ciclo, contrato, contratos, politica });
      if (cuenta === null) continue;
      resultado.cuentas.push(cuenta.paraAjustar);
      resultado.hechos.push(cuenta.hechos);
      resultado.avisos.push(...cuenta.avisos);
      if (cuenta.cuenta.pasaDelTope) resultado.excesos.push({ ...cuenta.cuenta, ...cuenta.extra });
      else if (cuenta.cuenta.diferenciaEnDiezmilesimas > 0n) resultado.faltantes.push(cuenta.cuenta);
    }
    return resultado;
  }

  /** El tercero que recibe la renta del contrato. */
  async arrendadorDe(operador: Operador, contratoId: string): Promise<string> {
    return (await this.dependencias.contratos.obtener(operador, contratoId)).contraparteTerceroId;
  }

  /** Los productos del cultivo y lo cosechado de cada uno. */
  private async loCosechado(ciclo: Ciclo) {
    const { rentas, cosechado } = this.dependencias;
    const delCultivo = await rentas.productosDelCultivo(ciclo.instantanea().cultivoId);
    const articuloIds = delCultivo.map(({ articuloId }) => articuloId);
    const cosechas = await cosechasPorArticulo(cosechado, { cicloId: ciclo.id.valor, articuloIds });
    return { delCultivo, cosechas };
  }

  /** De la siembra (real o planeada) a la última cosecha de cualquier producto; sin cosechas, hasta `fecha`. */
  private vidaDelCiclo(entrada: { ciclo: Ciclo; fecha: string; cosechas: ReadonlyMap<string, CosechaDelDia[]> }): {
    desde: string;
    hasta: string;
  } {
    const { fechaDeSiembra, fechaDeSiembraPlaneada } = entrada.ciclo.instantanea();
    const desde = fechaDeSiembra ?? fechaDeSiembraPlaneada;
    const ultima = ultimaCosecha(entrada.cosechas) ?? entrada.fecha;
    return { desde, hasta: ultima < desde ? desde : ultima };
  }

  /** Los contratos en porcentaje de las parcelas del ciclo que rigieron en su vida, más los que ya tienen devengos en él. */
  private async contratosDelCiclo(
    operador: Operador,
    entrada: { ciclo: Ciclo; fecha: string; cosechas: ReadonlyMap<string, CosechaDelDia[]> },
  ): Promise<ContratoDeRenta[]> {
    const { contratos, rentas } = this.dependencias;
    const { ciclo } = entrada;
    const parcelaIds = ciclo.instantanea().parcelas.map((parcela) => parcela.parcelaId);
    const { desde, hasta } = this.vidaDelCiclo(entrada);
    const deLasParcelas = await contratos.enEspecieDeParcelas(operador, { parcelaIds, fecha: desde, hasta });
    const conocidos = new Set(deLasParcelas.map((contrato) => contrato.contratoId));
    const conDevengos = (await rentas.contratosConDevengos(ciclo.id.valor)).filter((id) => !conocidos.has(id));
    const demas = await Promise.all(conDevengos.map((id) => contratos.obtener(operador, id)));
    return [...deLasParcelas, ...demas].filter((contrato) => contrato.formaDeRenta === 'especie_porcentaje');
  }

  /** La cuenta del contrato en el ciclo y lo que hace falta para ajustarla; nula si no se sabe qué artículo se cosecha. */
  private async cuentaDe(operador: Operador, entrada: EntradaDeCuenta) {
    const { ciclo, contrato, cosechas, delCultivo } = entrada;
    const delContrato = { cicloId: ciclo.id.valor, contratoId: contrato.contratoId };
    const devengos = await this.dependencias.rentas.devengosDelContrato(delContrato);
    const { cantidad, montoCentavos, ultimo } = resumenDe(devengos);
    const { parcelas, destinoId } = ciclo.instantanea();
    const producto = await this.producto.de(operador, { ...entrada, parcelas, destinoId, ultimo });
    if (producto === null) return null;
    const { articuloId } = producto;
    const { cosechado, avisos } = await this.cosechadoDe(operador, { ...entrada, articuloId, cosechas });
    // Con varios productos para escoger la renta queda en cero: el aviso los nombra.
    const paraElTope = producto.situacion === 'varios' ? null : cosechado;
    const cuenta = cuentaDeRentaEnPorcentaje(contrato, { devengado: cantidad, cosechado: paraElTope });
    if (cuenta === null) return null;
    const paraAjustar = await this.paraAjustar({
      ...{ cuenta, contrato, producto, resumen: { ultimo, montoCentavos } },
      delCultivo,
    });
    const hechos = await this.hechosDe({ contrato, producto, paraAjustar, cosechado: paraElTope ?? '0' });
    return { cuenta, paraAjustar, hechos, avisos, extra: { numeroDeContrato: contrato.numero, devengos } };
  }

  private async cosechadoDe(operador: Operador, entrada: EntradaDeCuenta & { articuloId: string }) {
    const { ciclo, articuloId } = entrada;
    const cosechas =
      entrada.cosechas.get(articuloId) ??
      (await this.dependencias.cosechado.porFecha({ cicloId: ciclo.id.valor, articuloId }));
    return this.cosechado.de(operador, { ...entrada, cosechas, parcelas: ciclo.instantanea().parcelas });
  }

  /** Lo que hace falta para ajustar la cuenta: el rubro, el artículo rotulado y los valores de referencia. */
  private async paraAjustar(entrada: {
    cuenta: CuentaConDiferencia;
    contrato: ContratoDeRenta;
    producto: ProductoDeLaCuenta;
    delCultivo: readonly ProductoDelCultivo[];
    resumen: { ultimo: DevengoDeRenta | undefined; montoCentavos: number };
  }): Promise<CuentaParaAjustar> {
    const { rentas } = this.dependencias;
    const { cuenta, contrato, producto, delCultivo, resumen } = entrada;
    const { articuloId, estado } = producto;
    const { ultimo, montoCentavos } = resumen;
    const rubroId = ultimo?.rubroId ?? (await rentas.rubroDeArrendamiento());
    const valores = valoresDe({ ultimo, producto: delCultivo.find((uno) => uno.articuloId === articuloId) });
    const { nombre: articuloNombre, unidad } = await rentas.descripcionDeArticulo(articuloId);
    return {
      ...{ cuenta, numeroDeContrato: contrato.numero, arrendante: contrato.contraparte },
      ...{ articuloId, articuloNombre, unidad, rubroId },
      ...{ devengadoEnCentavos: montoCentavos, mesDelUltimoDevengo: ultimo?.mes ?? null },
      ...valores,
      articuloDistinto: estado === 'por_confirmar' || estado === 'bloqueado' ? estado : null,
    };
  }

  private async nombreDeArticulo(articuloId: string): Promise<string> {
    return (await this.dependencias.rentas.descripcionDeArticulo(articuloId)).nombre;
  }

  private async hechosDe(entrada: {
    contrato: ContratoDeRenta;
    producto: ProductoDeLaCuenta;
    paraAjustar: CuentaParaAjustar;
    cosechado: string;
  }): Promise<HechosDeLaRenta> {
    const { contrato, producto, paraAjustar, cosechado } = entrada;
    const { situacion, estado, usadoSinCosecha } = producto;
    const { cuenta, articuloNombre, unidad, arrendante, numeroDeContrato } = paraAjustar;
    const otros = await Promise.all(producto.otros.map((id) => this.nombreDeArticulo(id)));
    const pactado = contrato.articuloId;
    return {
      ...{ arrendante, numeroDeContrato, situacion, estado, usadoSinCosecha, unidad, cosechado, otros },
      articuloPactado: pactado === null ? null : await this.nombreDeArticulo(pactado),
      textoDelContrato: contrato.producto,
      usado: articuloNombre,
      ...{ porcentaje: cuenta.porcentaje, tope: cuenta.tope },
      faltaEnDiezmilesimas: cuenta.diferenciaEnDiezmilesimas,
    };
  }
}

interface EntradaDeCuenta {
  ciclo: Ciclo;
  fecha: string;
  contrato: ContratoDeRenta;
  contratos: readonly ContratoDeRenta[];
  delCultivo: readonly ProductoDelCultivo[];
  cosechas: ReadonlyMap<string, CosechaDelDia[]>;
  politica: PoliticaDeRenta;
}
