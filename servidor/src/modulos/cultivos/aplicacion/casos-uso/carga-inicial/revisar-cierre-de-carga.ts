import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type {
  CifraDelCuadre,
  HallazgoDeCierre,
  RevisionDeCierreDeModulo,
} from '../../../../core/contratos/empresas.contratos.js';
import { diaAnterior } from '../../../dominio/saldo-inicial-del-ciclo.js';
import type {
  ConsultasDeCargaInicial,
  RegistroDeCarga,
  SaldoDeCultivos,
  SaldosDeCultivos,
} from '../../puertos/carga-inicial.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasDeCargaInicial;
  saldos: SaldosDeCultivos;
}

const MAXIMO_DE_AVISOS = 100;

const aviso = (codigo: string, mensaje: string, registro: RegistroDeCarga): HallazgoDeCierre => ({
  codigo,
  nivel: 'aviso',
  mensaje,
  registro,
});

function hallazgosDe(entrada: { sinSaldo: RegistroDeCarga[]; sinActivo: RegistroDeCarga[]; antesDe: string }) {
  return [
    ...entrada.sinSaldo.map((ciclo) =>
      aviso(
        'ciclo_sin_saldo_inicial',
        `El ciclo ${ciclo.nombre} empezó antes del ${entrada.antesDe} y no trae su costo acumulado al corte.`,
        ciclo,
      ),
    ),
    ...entrada.sinActivo.map((plantacion) =>
      aviso(
        'plantacion_en_produccion_sin_activo',
        `La plantación ${plantacion.nombre} está en producción y no tiene activo ligado en Activos fijos.`,
        plantacion,
      ),
    ),
  ].slice(0, MAXIMO_DE_AVISOS);
}

const totalDe = (saldos: readonly SaldoDeCultivos[], rol: string): number =>
  saldos.filter((saldo) => saldo.rol === rol).reduce((suma, saldo) => suma + saldo.montoCentavos, 0);

/** El total que Contabilidad recibirá en la apertura, por rol. */
function cifrasDe(saldos: readonly SaldoDeCultivos[]): CifraDelCuadre[] {
  return [
    cifraDeMonto('total_cultivos_en_proceso', 'Cultivo en proceso al corte', totalDe(saldos, 'cultivos_en_proceso')),
    cifraDeMonto(
      'total_plantaciones_en_formacion',
      'Plantaciones en formación al corte',
      totalDe(saldos, 'plantaciones_en_formacion'),
    ),
    cifraDeMonto(
      'total_bolsa_comun',
      'Bolsa común por distribuir al corte',
      totalDe(saldos, 'costos_agricolas_por_distribuir'),
    ),
  ];
}

const cifraDeMonto = (clave: string, etiqueta: string, centavos: number): CifraDelCuadre => ({
  clave,
  etiqueta,
  tipo: 'monto',
  valor: deCentavos(centavos),
  registro: null,
});

/**
 * La revisión de Cultivos al cerrar la carga inicial (EM-2, §8): avisa de los ciclos abiertos que ya empezaban antes de la
 * fecha de inicio sin su costo acumulado y de las plantaciones en producción sin activo, y da el total que Contabilidad
 * recibirá en la apertura (cultivo en proceso y plantaciones en formación al corte). Solo avisa: la carga puede cerrarse.
 */
export class RevisarCierreDeCargaEnCultivos {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, { fechaDeInicio }: { fechaDeInicio: string }): Promise<RevisionDeCierreDeModulo | null> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.revisar(fechaDeInicio));
  }

  private async revisar(fechaDeInicio: string): Promise<RevisionDeCierreDeModulo | null> {
    const { consultas, saldos } = this.dependencias;
    const corte = diaAnterior(fechaDeInicio);
    const sinSaldo = await consultas.ciclosSinSaldoInicial(fechaDeInicio);
    const sinActivo = await consultas.plantacionesSinActivo();
    const conSaldo = await consultas.ciclosConSaldoInicial();
    const delCorte = await saldos.hasta(corte);
    if (conSaldo === 0 && sinSaldo.length === 0 && sinActivo.length === 0 && delCorte.length === 0) return null;
    return {
      nombreDelModulo: 'Cultivos',
      resumen: `${conSaldo} ciclos con saldo inicial al ${corte}`,
      ruta: '/cultivos/ciclos',
      hallazgos: hallazgosDe({ sinSaldo, sinActivo, antesDe: fechaDeInicio }),
      cifras: cifrasDe(delCorte),
    };
  }
}
