import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { avisosDeLaBase } from './avisos-de-la-base.js';
import { CalculoDeLaBase, type PedidoDeLaBase } from './calculo-de-la-base.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import type { CuentaParaAjustar } from '../../../dominio/ajuste-de-renta-al-cerrar.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import type { PoliticaDeRenta } from '../../../dominio/politica-de-renta.js';
import { cuentaDeRentaEnPorcentaje, type CuentaConDiferencia } from '../../../dominio/reglas-de-renta-al-cerrar.js';
import type { AvisoDeCierre } from '../../dto/cierre.dto.js';
import type { ParcelasVisibles } from '../../puertos/siembras.js';
import { fechaLegible, resumenDe, valoresDe } from './resumen-de-renta-del-contrato.js';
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
  private readonly calculo: CalculoDeLaBase;

  constructor(private readonly dependencias: DependenciasDelRevisorDeRenta) {
    this.calculo = new CalculoDeLaBase(dependencias);
  }

  async revisar(operador: Operador, entrada: { ciclo: Ciclo; fecha: string }): Promise<CuentasDeRentaDelCiclo> {
    const politica = await this.dependencias.politica.politica(operador);
    const resultado: CuentasDeRentaDelCiclo = {
      ...{ cuentas: [], excesos: [], faltantes: [], avisos: [], politica },
      topeDuro: politica.porcentaje === 'a_la_cosecha',
    };
    const contratos = await this.calculo.contratosDelCiclo(operador, entrada);
    const baseVigente = politica.baseDeLaCosecha;
    for (const contrato of contratos) {
      const cuenta = await this.cuentaDe(operador, { ...entrada, contrato, contratos, baseVigente });
      if (cuenta === null) continue;
      resultado.cuentas.push(cuenta.paraAjustar);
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

  /** La cuenta del contrato en el ciclo y lo que hace falta para ajustarla; nula si no se sabe qué artículo se cosecha. */
  private async cuentaDe(operador: Operador, entrada: Omit<PedidoDeLaBase, 'articuloId'> & { fecha: string }) {
    const { rentas } = this.dependencias;
    const { ciclo, contrato } = entrada;
    const devengos = await rentas.devengosDelContrato({ cicloId: ciclo.id.valor, contratoId: contrato.contratoId });
    const principal = await rentas.principalDelCultivo(ciclo.instantanea().cultivoId);
    const { cantidad, montoCentavos, ultimo } = resumenDe(devengos);
    const articuloId = ultimo?.articuloId ?? principal?.articuloId;
    if (!articuloId) return null;
    const { cosechado, avisos } = await this.cosechadoDelContrato(operador, { ...entrada, articuloId });
    const cuenta = cuentaDeRentaEnPorcentaje(contrato, { devengado: cantidad, cosechado });
    if (cuenta === null) return null;
    const paraAjustar = await this.paraAjustar({
      cuenta,
      contrato,
      articuloId,
      principal,
      resumen: { ultimo, montoCentavos },
    });
    return { cuenta, paraAjustar, avisos, extra: { numeroDeContrato: contrato.numero, devengos } };
  }

  /** Lo que hace falta para ajustar la cuenta: el rubro, el artículo rotulado y los valores de referencia. */
  private async paraAjustar(entrada: {
    cuenta: CuentaConDiferencia;
    contrato: ContratoDeRenta;
    articuloId: string;
    principal: { articuloId: string; precioDeReferencia: string | null } | null;
    resumen: { ultimo: DevengoDeRenta | undefined; montoCentavos: number };
  }): Promise<CuentaParaAjustar> {
    const { rentas } = this.dependencias;
    const { cuenta, contrato, articuloId, principal, resumen } = entrada;
    const { ultimo, montoCentavos } = resumen;
    const rubroId = ultimo?.rubroId ?? (await rentas.rubroDeArrendamiento());
    const valores = valoresDe({ ultimo, principal, articuloId });
    const { nombre: articuloNombre, unidad } = await rentas.descripcionDeArticulo(articuloId);
    return {
      ...{ cuenta, numeroDeContrato: contrato.numero, arrendante: contrato.contraparte },
      ...{ articuloId, articuloNombre, unidad, rubroId },
      ...{ devengadoEnCentavos: montoCentavos, mesDelUltimoDevengo: ultimo?.mes ?? null },
      ...valores,
    };
  }

  /**
   * Lo cosechado del artículo que cuenta para el contrato, parcela por parcela y dentro de su vigencia; nulo si el ciclo
   * no tiene cosechas. Se explica la cuenta y se avisa lo que cayó fuera de todo contrato de una parcela.
   */
  private async cosechadoDelContrato(
    operador: Operador,
    entrada: PedidoDeLaBase & { fecha: string },
  ): Promise<{ cosechado: string | null; avisos: AvisoDeCierre[] }> {
    const { contrato, fecha, articuloId } = entrada;
    const base = await this.calculo.delContrato(entrada);
    const { unidad } = await this.dependencias.rentas.descripcionDeArticulo(articuloId);
    const fuera = await this.avisosDeFuera(operador, { fuera: base.fuera, fecha });
    return { cosechado: base.total, avisos: [...fuera, ...avisosDeLaBase(contrato, { base, unidad })] };
  }

  private async avisosDeFuera(
    operador: Operador,
    entrada: { fuera: readonly { fecha: string; numero: number; parcelaId: string }[]; fecha: string },
  ): Promise<AvisoDeCierre[]> {
    const avisos: AvisoDeCierre[] = [];
    for (const cosecha of entrada.fuera) {
      const parcela = await this.nombreDeParcela(operador, { parcelaId: cosecha.parcelaId, fecha: entrada.fecha });
      avisos.push({
        codigo: 'cosecha_fuera_de_contrato',
        mensaje: `La cosecha del ${fechaLegible(cosecha.fecha)} cae fuera del contrato ${cosecha.numero} (parcela ${parcela}); revise si se prorrogó.`,
      });
    }
    return avisos;
  }

  private async nombreDeParcela(operador: Operador, entrada: { parcelaId: string; fecha: string }): Promise<string> {
    const { parcelas } = this.dependencias;
    if (!parcelas) return entrada.parcelaId;
    try {
      return (await parcelas.enFecha(operador, entrada.parcelaId, entrada.fecha)).nombre;
    } catch (error) {
      if (error instanceof RecursoNoEncontrado) return entrada.parcelaId;
      throw error;
    }
  }
}
