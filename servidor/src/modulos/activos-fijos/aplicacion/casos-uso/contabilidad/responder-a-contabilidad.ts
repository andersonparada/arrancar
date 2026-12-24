import type {
  BaseDeActivo,
  LlaveDeEnlace,
  LineaDeSaldoDeAuxiliar,
  PropositoDeSaldos,
  RolDeCuenta,
  SaldosDeAuxiliares,
} from '../../../../core/contratos/contabilidad.contratos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CONTRAPARTIDAS_DE_COSTO_MANUAL, ETIQUETA_DE_CONTRAPARTIDA } from '../../../dominio/tipos-de-costo.js';
import type { CargaInicial } from '../../puertos/carga-inicial.js';
import type { ConsultasClases } from '../../puertos/consultas-clases.js';
import type { ConsultasDeReportes } from '../../puertos/consultas-de-reportes.js';
import type { ConsultasParaContabilidad } from '../../puertos/consultas-para-contabilidad.js';
import type { FechaDeInicioContable } from '../../puertos/fecha-de-inicio-contable.js';
import type { PuenteDeCompras } from '../../puertos/puente-de-compras.js';
import { avisosDelMesDelInicio } from './avisos-del-mes-del-inicio.js';
import { corteContable, ultimoDiaDelMes } from './corte-contable.js';
import { avisosDeLaPuente, lineasDeLaPuente } from './puente-en-la-apertura.js';
import { avisoDeDepreciacionSinCerrar, avisosDeCostosPosteriores, lineasDeApertura } from './saldos-de-apertura.js';
import { lineasDeCuadratura } from './saldos-de-cuadratura.js';

/** Los roles que llevan la clase de activo como llave del enlace. */
const ROLES_POR_CLASE: readonly RolDeCuenta[] = ['activo_fijo', 'depreciacion_acumulada', 'gasto_de_depreciacion'];

/** De dónde sale un costo sin factura en el libro: cada procedencia se puede enlazar a su cuenta. */
const llavesDeProcedencia = (): LlaveDeEnlace[] =>
  CONTRAPARTIDAS_DE_COSTO_MANUAL.map((llave) => ({ llave, nombre: ETIQUETA_DE_CONTRAPARTIDA[llave], activo: true }));

interface PreguntaDeSaldos {
  fecha: string;
  proposito: PropositoDeSaldos;
  comprasReversadasDespues?: string[];
}

/**
 * Responde a Contabilidad lo que Activos fijos sabe de su lado: las clases que se pueden enlazar
 * (`contabilidad.llaves_de_enlace`), el auxiliar al corte para la apertura y las cuadraturas, con sus avisos
 * (`contabilidad.saldos_de_auxiliares`), la puente de las compras sin capitalizar, y las bases
 * contable y fiscal de cada activo en uso (`contabilidad.bases_fiscales_y_contables`, CT-P18). Corre en la transacción
 * de quien pregunta.
 */
export class ResponderAContabilidadDeActivosFijos {
  constructor(
    private readonly dependencias: {
      consultas: ConsultasParaContabilidad;
      clases: Pick<ConsultasClases, 'listar'>;
      reportes: Pick<ConsultasDeReportes, 'activos' | 'mesDeLaCargaInicial'>;
      puente: PuenteDeCompras;
      carga: CargaInicial;
      inicioContable: FechaDeInicioContable;
    },
  ) {}

  async llaves({ rol }: { rol: RolDeCuenta }): Promise<LlaveDeEnlace[] | null> {
    if (rol === 'costos_manuales_de_activos') return llavesDeProcedencia();
    if (!ROLES_POR_CLASE.includes(rol)) return null;
    const clases = await this.dependencias.clases.listar();
    return clases.map(({ id, nombre, activo }) => ({ llave: id, nombre, activo }));
  }

  async saldos(
    operador: Operador,
    { fecha, proposito, comprasReversadasDespues }: PreguntaDeSaldos,
  ): Promise<SaldosDeAuxiliares> {
    const { consultas } = this.dependencias;
    const base = {
      nombreDelModulo: 'Activos fijos',
      lineas: [] as LineaDeSaldoDeAuxiliar[],
      pendientes: [] as string[],
    };
    if (proposito === 'cuadratura') {
      if (await consultas.depreciacionPendienteDelMes(fecha))
        base.pendientes.push(`La depreciación de ${fecha.slice(0, 7)} no está cerrada en Activos fijos.`);
      const puente = await this.pendienteDeCapitalizar(operador, { fecha, proposito, comprasReversadasDespues });
      base.lineas = [...(await this.lineasAlCorte(fecha)), ...lineasDeLaPuente(puente, { aunEnCero: true })];
      return base;
    }
    const pendiente = await this.pendienteDeCapitalizar(operador, { fecha, proposito });
    base.lineas = [
      ...lineasDeApertura(await this.lineasAlCorte(fecha), await consultas.cargaInicialAl(fecha)),
      ...lineasDeLaPuente(pendiente),
    ];
    base.pendientes = [...(await this.avisosDeApertura(operador, fecha)), ...avisosDeLaPuente(pendiente)];
    return base;
  }

  private async pendienteDeCapitalizar(operador: Operador, corte: PreguntaDeSaldos) {
    const { carga, inicioContable, puente } = this.dependencias;
    const { fechaDeInicio } = await carga.obtener(operador);
    return puente.pendienteAl({ ...corte, fechaDeInicio, inicioContable: await inicioContable.obtener(operador) });
  }

  /** La depreciación sin cerrar, los costos capitalizados después del corte y lo del mes de un inicio a mitad de mes. */
  private async avisosDeApertura(operador: Operador, fecha: string): Promise<string[]> {
    const { consultas, reportes } = this.dependencias;
    const avisos: string[] = [];
    const mes = corteContable(fecha).cuotasHasta!;
    const carga = await reportes.mesDeLaCargaInicial();
    const cubiertaPorLaCarga = carga !== null && carga >= mes;
    if (!cubiertaPorLaCarga && (await consultas.depreciacionPendienteDelMes(ultimoDiaDelMes(mes))))
      avisos.push(avisoDeDepreciacionSinCerrar(mes));
    const { fechaDeInicio } = await this.dependencias.carga.obtener(operador);
    avisos.push(...avisosDeCostosPosteriores(await consultas.activosConCostoPosterior({ fecha, fechaDeInicio })));
    return [...avisos, ...(await avisosDelMesDelInicio(consultas, fecha))];
  }

  /** Costo y depreciación acumulada por clase, y lo que sigue en construcción, de los activos vivos al último día del mes. */
  private async lineasAlCorte(fecha: string): Promise<LineaDeSaldoDeAuxiliar[]> {
    const { reportes, clases } = this.dependencias;
    const corte = corteContable(fecha);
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
