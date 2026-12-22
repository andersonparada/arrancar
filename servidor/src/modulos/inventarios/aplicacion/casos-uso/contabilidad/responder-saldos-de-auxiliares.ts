import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  LineaDeSaldoDeAuxiliar,
  PropositoDeSaldos,
  SaldosDeAuxiliares,
} from '../../../../core/contratos/contabilidad.contratos.js';
import { sumarDias } from '../../../dominio/fechas.js';
import { ETIQUETA_DE_TIPO_DE_INVENTARIO, type TipoDeInventario } from '../../../dominio/tipos-de-inventario.js';
import type { LecturasParaContabilidad } from '../../puertos/lecturas-para-contabilidad.js';

const DIAS_DE_AVISO_POR_OMISION = 30;

export interface DependenciasDeSaldosDeInventarios {
  lecturas: LecturasParaContabilidad;
  permisos: { tiene(operador: Operador, permiso: string): Promise<boolean> };
}

export interface PreguntaDeSaldos {
  fecha: string;
  proposito: PropositoDeSaldos;
  diasDeAvisoDelPuente?: number;
}

const linea = (datos: Omit<LineaDeSaldoDeAuxiliar, 'terceroId'>): LineaDeSaldoDeAuxiliar => ({
  ...datos,
  terceroId: null,
});

/**
 * Responde `contabilidad.saldos_de_auxiliares` con el inventario por tipo, lo pendiente de recibir en el puente y la
 * estimación de deterioro a la fecha; sirve para la apertura y las cuadraturas. Sin `inventarios.costos.ver` la respuesta
 * se marca `montosReservados`. Corre en la transacción de quien pregunta.
 */
export class ResponderSaldosDeAuxiliaresDeInventarios {
  constructor(private readonly dependencias: DependenciasDeSaldosDeInventarios) {}

  async ejecutar(operador: Operador, pregunta: PreguntaDeSaldos): Promise<SaldosDeAuxiliares> {
    const lineas = [
      ...(await this.delInventario(pregunta.fecha)),
      ...(await this.delPuente(pregunta.fecha)),
      ...(await this.deLaEstimacion(pregunta.fecha)),
    ];
    return {
      nombreDelModulo: 'Inventarios',
      lineas: lineas.filter(({ montoCentavos }) => montoCentavos !== 0),
      pendientes: await this.pendientes(pregunta),
      montosReservados: !(await this.dependencias.permisos.tiene(operador, 'inventarios.costos.ver')),
    };
  }

  private async delInventario(fecha: string): Promise<LineaDeSaldoDeAuxiliar[]> {
    const porTipo = await this.dependencias.lecturas.valorPorTipo(fecha);
    return porTipo.map(({ tipoDeInventario, centavos }) =>
      linea({
        rol: 'inventario',
        llave: tipoDeInventario,
        montoCentavos: Number(centavos),
        etiqueta: `Inventario: ${ETIQUETA_DE_TIPO_DE_INVENTARIO[tipoDeInventario as TipoDeInventario]}`,
      }),
    );
  }

  private async delPuente(fecha: string): Promise<LineaDeSaldoDeAuxiliar[]> {
    const montoCentavos = Number(await this.dependencias.lecturas.pendienteEnElPuente(fecha));
    const etiqueta = 'Compras de inventario sin recibir';
    return [linea({ rol: 'puente_compras_de_inventario', llave: null, montoCentavos, etiqueta })];
  }

  /** Es una cuenta que resta al activo: su saldo es acreedor. */
  private async deLaEstimacion(fecha: string): Promise<LineaDeSaldoDeAuxiliar[]> {
    const montoCentavos = -Number(await this.dependencias.lecturas.estimacionDeDeterioro(fecha));
    const etiqueta = 'Estimación de deterioro de inventarios';
    return [linea({ rol: 'estimacion_de_deterioro_de_inventarios', llave: null, montoCentavos, etiqueta })];
  }

  private async pendientes({ fecha, diasDeAvisoDelPuente }: PreguntaDeSaldos): Promise<string[]> {
    const dias = diasDeAvisoDelPuente ?? DIAS_DE_AVISO_POR_OMISION;
    const atrasadas = await this.dependencias.lecturas.comprasSinRecibir({
      alCorte: fecha,
      emitidasHasta: sumarDias(fecha, -dias),
    });
    if (!atrasadas) return [];
    const { cantidad, desde } = atrasadas;
    const [anio, mes, dia] = desde.split('-');
    return [`Compras sin recibir por más de ${dias} días: ${cantidad}, la más antigua del ${dia}/${mes}/${anio}.`];
  }
}
