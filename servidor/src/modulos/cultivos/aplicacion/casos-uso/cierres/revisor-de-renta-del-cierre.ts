import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import {
  cuentaDeRentaEnPorcentaje,
  type CuentaDeRentaEnPorcentaje,
} from '../../../dominio/reglas-de-renta-al-cerrar.js';
import { cosechadoEnLasParcelasDelContrato } from '../../../dominio/reglas-de-renta-por-cosecha.js';
import type {
  ConfiguracionDeRenta,
  ContratosDeRenta,
  CosechadoParaRenta,
  RentasDelCiclo,
} from '../../puertos/renta-en-especie.js';

export interface DependenciasDelRevisorDeRenta {
  rentas: RentasDelCiclo;
  contratos: ContratosDeRenta;
  cosechado: CosechadoParaRenta;
  politica: ConfiguracionDeRenta;
}

/** Cómo va la renta en porcentaje de un ciclo contra lo que se cosechó de verdad. */
export interface CuentasDeRentaDelCiclo {
  /** Contratos cuya renta pasa del % de la cosecha. */
  excesos: CuentaDeRentaEnPorcentaje[];
  /** Contratos con renta devengada por debajo del % de la cosecha. */
  faltantes: CuentaDeRentaEnPorcentaje[];
  /** Con `a_la_cosecha` el tope contra la cosecha es duro en todo momento; con `estimado_mensual_con_ajuste` se ajusta al cerrar. */
  topeDuro: boolean;
}

/**
 * Compara, contrato por contrato, la renta en porcentaje devengada en el ciclo con el % del contrato por lo cosechado en
 * sus parcelas (`diseno-cultivos.md` §5.11 y la respuesta del 2026-12-15 al punto 3 del contador). Con
 * `estimado_mensual_con_ajuste` la renta se estima mes a mes y aquí, al cerrar, se contrasta con la cosecha real.
 */
export class RevisorDeRentaDelCierre {
  constructor(private readonly dependencias: DependenciasDelRevisorDeRenta) {}

  async revisar(operador: Operador, ciclo: Ciclo): Promise<CuentasDeRentaDelCiclo> {
    const { rentas, politica } = this.dependencias;
    const { porcentaje } = await politica.politica(operador);
    const cuentas: CuentasDeRentaDelCiclo = { excesos: [], faltantes: [], topeDuro: porcentaje === 'a_la_cosecha' };
    for (const renta of await rentas.devengadasPorContrato(ciclo.id.valor)) {
      const cuenta = await this.cuentaDe(operador, { ciclo, renta });
      if (cuenta === null) continue;
      if (cuenta.pasaDelTope) cuentas.excesos.push(cuenta);
      else if (cuenta.devengado !== cuenta.tope) cuentas.faltantes.push(cuenta);
    }
    return cuentas;
  }

  private async cuentaDe(
    operador: Operador,
    entrada: { ciclo: Ciclo; renta: { contratoId: string; articuloId: string; cantidad: string } },
  ) {
    const { ciclo, renta } = entrada;
    const contrato = await this.dependencias.contratos.obtener(operador, renta.contratoId);
    const cosechado = await this.dependencias.cosechado.delArticulo({
      cicloId: ciclo.id.valor,
      articuloId: renta.articuloId,
    });
    const delContrato = cosechadoEnLasParcelasDelContrato(cosechado, {
      contrato,
      parcelas: ciclo.instantanea().parcelas,
    });
    return cuentaDeRentaEnPorcentaje(contrato, { devengado: renta.cantidad, cosechado: delContrato });
  }
}
