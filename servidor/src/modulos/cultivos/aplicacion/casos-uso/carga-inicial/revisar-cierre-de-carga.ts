import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type {
  CifraDelCuadre,
  HallazgoDeCierre,
  RevisionDeCierreDeModulo,
} from '../../../../core/contratos/empresas.contratos.js';
import { diaAnterior } from '../../../dominio/saldo-inicial-del-ciclo.js';
import { enDiaMesAnio } from '../../../dominio/subproducto-tras-cierre.js';
import type { ConsultasDeCargaInicial, ResumenDeCargaInicial, SaldosDeCultivos } from '../../puertos/carga-inicial.js';
import type { PermisosDelOperador } from '../../puertos/reapertura-de-activos-fijos.js';
import { avisoDeCifrasReservadas, cifrasDeCarga, hallazgosDeCarga } from './hallazgos-de-carga-inicial.js';
import { hallazgoDeCostosAnteriores, hallazgosDeComprasYCortes } from './hallazgos-de-compras-y-cortes.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasDeCargaInicial;
  saldos: SaldosDeCultivos;
  permisos: PermisosDelOperador;
}

const resumenDeLaRevision = (ciclos: number, corte: string): string =>
  `${ciclos === 1 ? '1 ciclo' : `${ciclos} ciclos`} con saldo inicial. El corte esperado es el ${enDiaMesAnio(corte)}.`;

/**
 * La revisión de Cultivos al cerrar la carga inicial (EM-2, §8): avisa de los ciclos abiertos que ya empezaban antes de la
 * fecha de inicio sin su costo acumulado y de las plantaciones en producción sin activo (nombra los que el operador ve, hasta
 * 100, y cuenta el resto de la empresa), y da el total que Contabilidad recibirá en la apertura (cultivo en proceso,
 * plantaciones en formación y bolsa común). Las cifras de monto solo van a quien tiene `cultivos.costos.ver` y ve todas las
 * localidades (S-3, S-1): son las de toda la empresa, las mismas que recibe Contabilidad; sin eso, sale un aviso. Avisa además
 * de las compras anteriores cargadas aparte del saldo y de los cortes distintos (CU-9d). No bloquea; solo pide motivo si quedan
 * costos anteriores al inicio.
 */
export class RevisarCierreDeCargaEnCultivos {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, { fechaDeInicio }: { fechaDeInicio: string }): Promise<RevisionDeCierreDeModulo | null> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.revisar(operador, fechaDeInicio));
  }

  private async revisar(operador: Operador, fechaDeInicio: string): Promise<RevisionDeCierreDeModulo | null> {
    const { consultas } = this.dependencias;
    const corte = diaAnterior(fechaDeInicio);
    const resumen = await consultas.resumenDeLaEmpresa(fechaDeInicio);
    const hallazgos = await this.hallazgos(fechaDeInicio, resumen);
    const cifras = await this.cifras(operador, { corte, resumen });
    if (cifras !== null && cifras.length === 0 && resumen.ciclosConSaldo === 0 && hallazgos.length === 0) return null;
    return {
      nombreDelModulo: 'Cultivos',
      resumen: resumenDeLaRevision(resumen.ciclosConSaldo, corte),
      ruta: '/cultivos/ciclos',
      hallazgos: cifras === null ? [...hallazgos, avisoDeCifrasReservadas()] : hallazgos,
      cifras: cifras ?? [],
    };
  }

  /** Siempre en el mismo orden: Empresas firma la revisión con una huella. */
  private async hallazgos(fechaDeInicio: string, resumen: ResumenDeCargaInicial): Promise<HallazgoDeCierre[]> {
    const { consultas } = this.dependencias;
    const costos = await consultas.costosAntesDe(fechaDeInicio);
    const sinSaldo = await consultas.ciclosSinSaldoInicial(fechaDeInicio);
    const sinActivo = await consultas.plantacionesSinActivo();
    const renglones = await consultas.revisionDeSaldosIniciales(fechaDeInicio);
    return [
      ...hallazgoDeCostosAnteriores(costos, fechaDeInicio),
      ...hallazgosDeCarga({
        sinSaldo: { nombrados: sinSaldo, totalDeLaEmpresa: resumen.ciclosSinSaldo },
        sinActivo: { nombrados: sinActivo, totalDeLaEmpresa: resumen.plantacionesSinActivo },
        antesDe: fechaDeInicio,
      }),
      ...hallazgosDeComprasYCortes(renglones, fechaDeInicio),
    ];
  }

  /** Las cifras de monto (vacías si no hay saldos), o `null` si el operador no puede verlas. */
  private async cifras(
    operador: Operador,
    entrada: { corte: string; resumen: ResumenDeCargaInicial },
  ): Promise<CifraDelCuadre[] | null> {
    const { permisos, consultas, saldos } = this.dependencias;
    if (!(await permisos.tiene(operador, 'cultivos.costos.ver'))) return null;
    if ((await consultas.localidadesQueVe()) < entrada.resumen.localidades) return null;
    const delCorte = await saldos.hasta(entrada.corte);
    return delCorte.length === 0 ? [] : cifrasDeCarga(delCorte);
  }
}
