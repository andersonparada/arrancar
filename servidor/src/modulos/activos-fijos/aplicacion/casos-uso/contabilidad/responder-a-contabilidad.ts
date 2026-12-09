import type {
  BaseDeActivo,
  LlaveDeEnlace,
  LineaDeSaldoDeAuxiliar,
  PropositoDeSaldos,
  RolDeCuenta,
  SaldosDeAuxiliares,
} from '../../../../core/contratos/contabilidad.contratos.js';
import type { ConsultasClases } from '../../puertos/consultas-clases.js';
import type { ConsultasDeReportes } from '../../puertos/consultas-de-reportes.js';
import type { ConsultasParaContabilidad, SaldoInicialDeUnaClase } from '../../puertos/consultas-para-contabilidad.js';
import { lineasDeCuadratura } from './saldos-de-cuadratura.js';

/** Los roles que llevan la clase de activo como llave del enlace. */
const ROLES_POR_CLASE: readonly RolDeCuenta[] = ['activo_fijo', 'depreciacion_acumulada', 'gasto_de_depreciacion'];

const AVISO_DE_MOVIMIENTOS =
  'Hay activos capitalizados o meses de depreciación cerrados después de la carga inicial: la apertura de Activos fijos ' +
  'solo trae los saldos iniciales.';

/** El costo de una clase a su cuenta (o a «construcciones en curso») y su depreciación acumulada, con su signo contable. */
function lineasDeLaClase(saldo: SaldoInicialDeUnaClase): LineaDeSaldoDeAuxiliar[] {
  const costo: LineaDeSaldoDeAuxiliar = saldo.enConstruccion
    ? { rol: 'construcciones_en_curso', llave: null, terceroId: null, montoCentavos: saldo.costoCentavos, etiqueta: '' }
    : { rol: 'activo_fijo', llave: saldo.claseId, terceroId: null, montoCentavos: saldo.costoCentavos, etiqueta: '' };
  const lineas = [{ ...costo, etiqueta: `Activos de ${saldo.nombre}` }];
  if (saldo.acumuladaContableCentavos > 0)
    lineas.push({
      rol: 'depreciacion_acumulada',
      llave: saldo.claseId,
      terceroId: null,
      montoCentavos: -saldo.acumuladaContableCentavos,
      etiqueta: `Depreciación acumulada de ${saldo.nombre}`,
    });
  return lineas;
}

/**
 * Responde a Contabilidad lo que Activos fijos sabe de su lado: las clases que se pueden enlazar
 * (`contabilidad.llaves_de_enlace`), los saldos iniciales para la apertura y el aviso de la depreciación del mes sin cerrar
 * para las cuadraturas (`contabilidad.saldos_de_auxiliares`), y las bases contable y fiscal de cada activo en uso
 * (`contabilidad.bases_fiscales_y_contables`, CT-P18). Corre en la transacción de quien pregunta.
 */
export class ResponderAContabilidadDeActivosFijos {
  constructor(
    private readonly dependencias: {
      consultas: ConsultasParaContabilidad;
      clases: Pick<ConsultasClases, 'listar'>;
      reportes: Pick<ConsultasDeReportes, 'activos'>;
    },
  ) {}

  async llaves({ rol }: { rol: RolDeCuenta }): Promise<LlaveDeEnlace[] | null> {
    if (!ROLES_POR_CLASE.includes(rol)) return null;
    const clases = await this.dependencias.clases.listar();
    return clases.map(({ id, nombre, activo }) => ({ llave: id, nombre, activo }));
  }

  async saldos({ fecha, proposito }: { fecha: string; proposito: PropositoDeSaldos }): Promise<SaldosDeAuxiliares> {
    const { consultas } = this.dependencias;
    const base = {
      nombreDelModulo: 'Activos fijos',
      lineas: [] as LineaDeSaldoDeAuxiliar[],
      pendientes: [] as string[],
    };
    if (proposito === 'cuadratura') {
      if (await consultas.depreciacionPendienteDelMes(fecha))
        base.pendientes.push(`La depreciación de ${fecha.slice(0, 7)} no está cerrada en Activos fijos.`);
      base.lineas = await this.lineasAlCorte(fecha);
      return base;
    }
    base.lineas = (await consultas.saldosInicialesAl(fecha)).flatMap(lineasDeLaClase);
    if (await consultas.hayMovimientosDespuesDeLaCarga(fecha)) base.pendientes.push(AVISO_DE_MOVIMIENTOS);
    return base;
  }

  /** Costo y depreciación acumulada por clase, y lo que sigue en construcción, de los activos vivos al último día del mes. */
  private async lineasAlCorte(fecha: string): Promise<LineaDeSaldoDeAuxiliar[]> {
    const { reportes, clases } = this.dependencias;
    const corte = { periodo: `${fecha.slice(0, 7)}-01`, ultimoDia: fecha };
    const pedir = (estado: 'en_uso' | 'en_construccion') =>
      reportes.activos({ corte, estado, tiposDeRegistro: ['activo'], fechasDeCostos: 'del_asiento' });
    return lineasDeCuadratura({
      clases: await clases.listar(),
      enUso: await pedir('en_uso'),
      enConstruccion: await pedir('en_construccion'),
    });
  }

  /** Costo menos depreciación contable, y base fiscal menos depreciación fiscal, de los activos en uso al corte. */
  async bases({ fecha }: { fecha: string }): Promise<{ activos: BaseDeActivo[] }> {
    const filas = await this.dependencias.reportes.activos({
      corte: { periodo: `${fecha.slice(0, 7)}-01`, ultimoDia: fecha },
      estado: 'en_uso',
      tiposDeRegistro: ['activo'],
    });
    return {
      activos: filas.map((fila) => ({
        activoId: fila.id,
        nombre: `${fila.codigo} ${fila.descripcion}`,
        baseContableCentavos: fila.costoCentavos - fila.acumuladaContableCentavos,
        baseFiscalCentavos: fila.baseFiscalCentavos - fila.acumuladaFiscalCentavos,
      })),
    };
  }
}
