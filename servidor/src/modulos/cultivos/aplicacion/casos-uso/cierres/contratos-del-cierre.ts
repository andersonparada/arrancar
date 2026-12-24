import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContratoDeRenta } from '../../../../core/contratos/parcelas.contratos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { ultimaCosecha, type ArticuloCosechado } from '../../../dominio/lo-cosechado.js';
import type { ContratosDeRenta, RentasDelCiclo } from '../../puertos/renta-en-especie.js';
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';

export interface EntradaDeContratosDelCierre {
  ciclo: Ciclo;
  fecha: string;
  cosechas: ReadonlyMap<string, ArticuloCosechado>;
  /** Al cerrar se toman los candados de las rentas antes de dar por leídos los contratos. */
  alCerrar?: boolean;
}

/** Los contratos cuya renta en porcentaje entra al cierre de un ciclo. */
export class ContratosDelCierre {
  constructor(private readonly dependencias: { contratos: ContratosDeRenta; rentas: RentasDelCiclo }) {}

  /** Los contratos en porcentaje de las parcelas del ciclo que rigieron en su vida, más los que ya tienen devengos en él. */
  async enPorcentaje(operador: Operador, entrada: EntradaDeContratosDelCierre): Promise<ContratoDeRenta[]> {
    const contratos = entrada.alCerrar
      ? await this.bloqueados(operador, entrada)
      : await this.delCiclo(operador, entrada);
    return contratos.filter((contrato) => contrato.formaDeRenta === 'especie_porcentaje');
  }

  /**
   * Toma el candado de cada contrato, en orden de identificador, y los vuelve a leer: otra transacción pudo cambiarlos
   * antes de soltar el candado. Repite mientras la lectura traiga alguno sin bloquear. El orden ciclo, candado y
   * contrato es el mismo del devengo a mano.
   */
  private async bloqueados(operador: Operador, entrada: EntradaDeContratosDelCierre): Promise<ContratoDeRenta[]> {
    const tomados = new Set<string>();
    let contratos = await this.delCiclo(operador, entrada);
    for (;;) {
      const nuevos = contratos.map(({ contratoId }) => contratoId).filter((id) => !tomados.has(id));
      if (nuevos.length === 0) return contratos;
      for (const id of nuevos.sort()) {
        await this.dependencias.rentas.bloquearRentasDelContrato(id);
        tomados.add(id);
      }
      contratos = await this.delCiclo(operador, entrada);
    }
  }

  private async delCiclo(operador: Operador, entrada: EntradaDeContratosDelCierre): Promise<ContratoDeRenta[]> {
    const { contratos, rentas } = this.dependencias;
    const { ciclo } = entrada;
    const parcelaIds = ciclo.instantanea().parcelas.map((parcela) => parcela.parcelaId);
    const { desde, hasta } = vidaDelCiclo(entrada);
    const deLasParcelas = await contratos.enEspecieDeParcelas(operador, { parcelaIds, fecha: desde, hasta });
    const conocidos = new Set(deLasParcelas.map((contrato) => contrato.contratoId));
    const conDevengos = (await rentas.contratosConDevengos(ciclo.id.valor)).filter((id) => !conocidos.has(id));
    const demas = await unoPorUno(conDevengos, (id) => contratos.obtener(operador, id, parcelaIds));
    return [...deLasParcelas, ...demas];
  }
}

/** De la siembra (real o planeada) a la última cosecha de cualquier producto; sin cosechas, hasta `fecha`. */
function vidaDelCiclo(entrada: EntradaDeContratosDelCierre): { desde: string; hasta: string } {
  const { fechaDeSiembra, fechaDeSiembraPlaneada } = entrada.ciclo.instantanea();
  const desde = fechaDeSiembra ?? fechaDeSiembraPlaneada;
  const ultima = ultimaCosecha(entrada.cosechas) ?? entrada.fecha;
  return { desde, hasta: ultima < desde ? desde : ultima };
}
