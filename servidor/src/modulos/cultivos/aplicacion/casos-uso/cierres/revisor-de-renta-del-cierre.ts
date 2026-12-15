import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import type { CuentaParaAjustar } from '../../../dominio/ajuste-de-renta-al-cerrar.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { PoliticaDeRenta } from '../../../dominio/politica-de-renta.js';
import { cuentaDeRentaEnPorcentaje, type CuentaConDiferencia } from '../../../dominio/reglas-de-renta-al-cerrar.js';
import { aTexto, cosechadoEnLasParcelasDelContrato } from '../../../dominio/reglas-de-renta-por-cosecha.js';
import { cantidadEnDiezmilesimas } from '../../../dominio/renta-en-especie.js';
import type {
  ConfiguracionDeRenta,
  ContratosDeRenta,
  CosechadoParaRenta,
  DevengoDeRenta,
  RentasDelCiclo,
} from '../../puertos/renta-en-especie.js';

export interface DependenciasDelRevisorDeRenta {
  rentas: RentasDelCiclo;
  contratos: ContratosDeRenta;
  cosechado: CosechadoParaRenta;
  politica: ConfiguracionDeRenta;
}

/** Cómo va la renta en porcentaje de un ciclo contra lo que se cosechó de verdad. */
/** Los datos de una cuenta que pueden viajar en un error (sin los enteros grandes, que no se serializan). */
export function paraElError<T extends { diferenciaEnDiezmilesimas?: bigint }>(
  cuenta: T,
): Omit<T, 'diferenciaEnDiezmilesimas'> {
  const { diferenciaEnDiezmilesimas: _omitida, ...resto } = cuenta;
  return resto;
}

export interface CuentasDeRentaDelCiclo {
  /** Todos los contratos en porcentaje del ciclo (con devengos o sin ellos), con lo que hace falta para ajustarlos. */
  cuentas: CuentaParaAjustar[];
  /** Contratos cuya renta pasa del % de la cosecha. */
  excesos: Array<CuentaConDiferencia & { numeroDeContrato: number; devengos: DevengoDeRenta[] }>;
  /** Contratos con renta devengada por debajo del % de la cosecha. */
  faltantes: CuentaConDiferencia[];
  /** Con `a_la_cosecha` el tope contra la cosecha es duro en todo momento; con `estimado_mensual_con_ajuste` se ajusta al cerrar. */
  topeDuro: boolean;
  politica: PoliticaDeRenta;
}

/** Los devengos de un contrato sumados: cantidad en diezmilésimas, monto en centavos y el último artículo, valor y rubro. */
function resumenDe(devengos: readonly DevengoDeRenta[]) {
  const ultimo = devengos.at(-1);
  const cantidad = devengos.reduce((suma, devengo) => suma + cantidadEnDiezmilesimas(devengo.cantidad), 0n);
  const montoCentavos = devengos.reduce((suma, devengo) => suma + devengo.montoCentavos, 0);
  return { cantidad: aTexto(cantidad), montoCentavos, ultimo };
}

/** El valor del último devengo del contrato y, si el artículo es el principal, su precio de catálogo. */
function valoresDe(entrada: {
  ultimo: DevengoDeRenta | undefined;
  principal: { articuloId: string; precioDeReferencia: string | null } | null;
  articuloId: string;
}) {
  const { ultimo, principal, articuloId } = entrada;
  return {
    ultimoValorUnitario: ultimo?.valorUnitario ?? null,
    valorDeCatalogo: principal?.articuloId === articuloId ? principal.precioDeReferencia : null,
  };
}

/**
 * Compara, contrato por contrato, la renta en porcentaje devengada en el ciclo con el % del contrato por lo cosechado en
 * sus parcelas (`diseno-cultivos.md` §5.11 y las respuestas del 2026-12-15). Entran los contratos que cubren las parcelas
 * del ciclo aunque no tengan devengos, y sin cosecha vigente el tope es cero.
 */
export class RevisorDeRentaDelCierre {
  constructor(private readonly dependencias: DependenciasDelRevisorDeRenta) {}

  async revisar(operador: Operador, entrada: { ciclo: Ciclo; fecha: string }): Promise<CuentasDeRentaDelCiclo> {
    const politica = await this.dependencias.politica.politica(operador);
    const resultado: CuentasDeRentaDelCiclo = {
      ...{ cuentas: [], excesos: [], faltantes: [], politica },
      topeDuro: politica.porcentaje === 'a_la_cosecha',
    };
    for (const contrato of await this.contratosDelCiclo(operador, entrada)) {
      const cuenta = await this.cuentaDe(entrada.ciclo, contrato);
      if (cuenta === null) continue;
      resultado.cuentas.push(cuenta.paraAjustar);
      if (cuenta.cuenta.pasaDelTope) resultado.excesos.push({ ...cuenta.cuenta, ...cuenta.extra });
      else if (cuenta.cuenta.diferenciaEnDiezmilesimas > 0n) resultado.faltantes.push(cuenta.cuenta);
    }
    return resultado;
  }

  /** Los contratos en porcentaje de las parcelas del ciclo más los que ya tienen devengos en él. */
  private async contratosDelCiclo(
    operador: Operador,
    entrada: { ciclo: Ciclo; fecha: string },
  ): Promise<ContratoDeRenta[]> {
    const { contratos, rentas } = this.dependencias;
    const { ciclo, fecha } = entrada;
    const parcelaIds = ciclo.instantanea().parcelas.map((parcela) => parcela.parcelaId);
    const deLasParcelas = await contratos.enEspecieDeParcelas(operador, { parcelaIds, fecha });
    const conocidos = new Set(deLasParcelas.map((contrato) => contrato.contratoId));
    const conDevengos = (await rentas.contratosConDevengos(ciclo.id.valor)).filter((id) => !conocidos.has(id));
    const demas = await Promise.all(conDevengos.map((id) => contratos.obtener(operador, id)));
    return [...deLasParcelas, ...demas].filter((contrato) => contrato.formaDeRenta === 'especie_porcentaje');
  }

  /** La cuenta del contrato en el ciclo y lo que hace falta para ajustarla; nula si no se sabe qué artículo se cosecha. */
  private async cuentaDe(ciclo: Ciclo, contrato: ContratoDeRenta) {
    const { rentas } = this.dependencias;
    const devengos = await rentas.devengosDelContrato({ cicloId: ciclo.id.valor, contratoId: contrato.contratoId });
    const principal = await rentas.principalDelCultivo(ciclo.instantanea().cultivoId);
    const { cantidad, montoCentavos, ultimo } = resumenDe(devengos);
    const articuloId = ultimo?.articuloId ?? principal?.articuloId;
    if (!articuloId) return null;
    const delContrato = await this.cosechadoDelContrato(ciclo, { contrato, articuloId });
    const cuenta = cuentaDeRentaEnPorcentaje(contrato, { devengado: cantidad, cosechado: delContrato });
    if (cuenta === null) return null;
    const rubroId = ultimo?.rubroId ?? (await rentas.rubroDeArrendamiento());
    const valores = valoresDe({ ultimo, principal, articuloId });
    const paraAjustar: CuentaParaAjustar = {
      ...{ cuenta, numeroDeContrato: contrato.numero, articuloId, rubroId, devengadoEnCentavos: montoCentavos },
      ...valores,
    };
    return { cuenta, paraAjustar, extra: { numeroDeContrato: contrato.numero, devengos } };
  }

  /** Lo cosechado del artículo en las parcelas del contrato; nulo si el ciclo no tiene cosechas vigentes. */
  private async cosechadoDelContrato(ciclo: Ciclo, entrada: { contrato: ContratoDeRenta; articuloId: string }) {
    const total = await this.dependencias.cosechado.delArticulo({
      cicloId: ciclo.id.valor,
      articuloId: entrada.articuloId,
    });
    return cosechadoEnLasParcelasDelContrato(total, {
      contrato: entrada.contrato,
      parcelas: ciclo.instantanea().parcelas,
    });
  }
}
