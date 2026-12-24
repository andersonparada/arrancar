import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import type { CuentaParaAjustar } from '../../../dominio/ajuste-de-renta-al-cerrar.js';
import type { HechosDeLaRenta } from '../../../dominio/avisos-de-renta-al-cerrar.js';
import type { BaseDeLaCosecha } from '../../../dominio/base-de-la-cosecha.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { cosechadoPorArticulo, type ArticuloCosechado } from '../../../dominio/lo-cosechado.js';
import type { PoliticaDeRenta } from '../../../dominio/politica-de-renta.js';
import { precioDeCatalogo } from '../../../dominio/producto-principal.js';
import { cuentaDeRentaEnPorcentaje, type CuentaConDiferencia } from '../../../dominio/reglas-de-renta-al-cerrar.js';
import type { AvisoDeCierre } from '../../dto/cierre.dto.js';
import type { ParcelasVisibles } from '../../puertos/siembras.js';
import { ContratosDelCierre } from './contratos-del-cierre.js';
import { CosechadoParaElContrato } from './cosechado-para-el-contrato.js';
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
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';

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
  excesos: Array<
    CuentaConDiferencia & {
      numeroDeContrato: number;
      devengos: DevengoDeRenta[];
      articuloNombre: string;
      unidad: string;
    }
  >;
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
  private readonly delCierre: ContratosDelCierre;

  constructor(private readonly dependencias: DependenciasDelRevisorDeRenta) {
    this.producto = new ProductoDeLaRentaAlCerrar(dependencias.rentas);
    this.cosechado = new CosechadoParaElContrato(dependencias.parcelas);
    this.delCierre = new ContratosDelCierre(dependencias);
  }

  async revisar(
    operador: Operador,
    entrada: { ciclo: Ciclo; fecha: string; alCerrar?: boolean },
  ): Promise<CuentasDeRentaDelCiclo> {
    const politica = await this.dependencias.politica.politica(operador);
    const resultado: CuentasDeRentaDelCiclo = {
      ...{ cuentas: [], excesos: [], faltantes: [], hechos: [], avisos: [], politica },
      topeDuro: politica.porcentaje === 'a_la_cosecha',
    };
    const ciclo = await this.loCosechado(entrada.ciclo);
    const contratos = await this.delCierre.enPorcentaje(operador, { ...entrada, cosechas: ciclo.cosechas });
    for (const contrato of contratos) {
      const cuenta = await this.cuentaDe(operador, { ...entrada, ...ciclo, contrato, politica });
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

  /** Los productos que hoy tiene el cultivo (principal y precios) y lo que el ciclo cosechó, esté o no en ellos. */
  private async loCosechado(ciclo: Ciclo) {
    const { rentas, cosechado } = this.dependencias;
    const delCultivo = await rentas.productosDelCultivo(ciclo.instantanea().cultivoId);
    const cosechas = cosechadoPorArticulo(await cosechado.delCiclo(ciclo.id.valor));
    return { delCultivo, cosechas };
  }

  /** La cuenta del contrato en el ciclo y lo que hace falta para ajustarla; nula si no se sabe qué artículo se cosecha. */
  private async cuentaDe(operador: Operador, entrada: EntradaDeCuenta) {
    const { ciclo, contrato, delCultivo } = entrada;
    const delContrato = { cicloId: ciclo.id.valor, contratoId: contrato.contratoId };
    const devengos = await this.dependencias.rentas.devengosDelContrato(delContrato);
    const { cantidad, montoCentavos, ultimo } = resumenDe(devengos);
    const { parcelas, destinoId } = ciclo.instantanea();
    const base = ciclo.baseDeLaCosecha ?? entrada.politica.baseDeLaCosecha;
    const producto = await this.producto.de(operador, { ...entrada, parcelas, destinoId, ultimo, base });
    if (producto === null) return null;
    const { articuloId } = producto;
    const calculo = await this.cosechadoDe(operador, { ...entrada, articuloId, base });
    const { cosechado } = calculo;
    // Con varios productos para escoger la renta queda en cero: el aviso los nombra y no se muestra la cuenta.
    const avisos = producto.situacion === 'varios' ? [] : calculo.avisos;
    const paraElTope = producto.situacion === 'varios' ? null : cosechado;
    const cuenta = cuentaDeRentaEnPorcentaje(contrato, { devengado: cantidad, cosechado: paraElTope });
    if (cuenta === null) return null;
    const precio = precioDeCatalogo(delCultivo, { articuloId, destinoId });
    const resumen = { ultimo, montoCentavos, precio };
    const paraAjustar = await this.paraAjustar({ cuenta, contrato, producto, resumen });
    const hechos = await this.hechosDe({ contrato, producto, paraAjustar, cosechado: paraElTope ?? '0' });
    const { articuloNombre, unidad } = paraAjustar;
    const extra = { numeroDeContrato: contrato.numero, devengos, articuloNombre, unidad };
    return { cuenta, paraAjustar, hechos, avisos, extra };
  }

  private async cosechadoDe(
    operador: Operador,
    entrada: EntradaDeCuenta & { articuloId: string; base: BaseDeLaCosecha },
  ) {
    const { articuloId, cosechas } = entrada;
    const producto = await this.dependencias.rentas.descripcionDeArticulo(articuloId);
    return this.cosechado.de(operador, {
      ...entrada,
      cosechas: cosechas.get(articuloId)?.dias ?? [],
      parcelas: entrada.ciclo.instantanea().parcelas,
      hayCosechas: cosechas.size > 0,
      producto,
    });
  }

  /** Lo que hace falta para ajustar la cuenta: el rubro, el artículo rotulado y los valores de referencia. */
  private async paraAjustar(entrada: {
    cuenta: CuentaConDiferencia;
    contrato: ContratoDeRenta;
    producto: ProductoDeLaCuenta;
    resumen: { ultimo: DevengoDeRenta | undefined; montoCentavos: number; precio: string | null };
  }): Promise<CuentaParaAjustar> {
    const { rentas } = this.dependencias;
    const { cuenta, contrato, producto, resumen } = entrada;
    const { articuloId, estado } = producto;
    const { ultimo, montoCentavos } = resumen;
    const rubroId = ultimo?.rubroId ?? (await rentas.rubroDeArrendamiento());
    const valores = valoresDe({ ultimo, precioDeCatalogo: resumen.precio });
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
    const otros = await unoPorUno(producto.otros, (id) => this.nombreDeArticulo(id));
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
  delCultivo: readonly ProductoDelCultivo[];
  cosechas: ReadonlyMap<string, ArticuloCosechado>;
  politica: PoliticaDeRenta;
}
