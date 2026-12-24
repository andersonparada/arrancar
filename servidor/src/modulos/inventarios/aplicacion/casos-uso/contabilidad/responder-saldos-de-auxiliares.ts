import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  LineaDeSaldoDeAuxiliar,
  PropositoDeSaldos,
  SaldosDeAuxiliares,
} from '../../../../core/contratos/contabilidad.contratos.js';
import { sumarDias } from '../../../dominio/fechas.js';
import {
  ETIQUETA_DE_TIPO_DE_INVENTARIO,
  TIPOS_DE_INVENTARIO,
  type TipoDeInventario,
} from '../../../dominio/tipos-de-inventario.js';
import type { CargaInicial } from '../../puertos/entorno-del-kardex.js';
import type { FechaDeInicioContable } from '../../puertos/fecha-de-inicio-contable.js';
import type { CorteDelPuente, LecturasParaContabilidad } from '../../puertos/lecturas-para-contabilidad.js';

const DIAS_DE_AVISO_POR_OMISION = 30;

export interface DependenciasDeSaldosDeInventarios {
  lecturas: LecturasParaContabilidad;
  carga: CargaInicial;
  inicioContable: FechaDeInicioContable;
  permisos: { tiene(operador: Operador, permiso: string): Promise<boolean> };
}

export interface PreguntaDeSaldos {
  fecha: string;
  proposito: PropositoDeSaldos;
  diasDeAvisoDelPuente?: number;
  comprasReversadasDespues?: string[];
}

const linea = (datos: Omit<LineaDeSaldoDeAuxiliar, 'terceroId'>): LineaDeSaldoDeAuxiliar => ({
  ...datos,
  terceroId: null,
});

/**
 * Responde `contabilidad.saldos_de_auxiliares` con el inventario por tipo, lo pendiente de recibir en el puente y la
 * estimación de deterioro a la fecha; sirve para la apertura y las cuadraturas. En la cuadratura informa todo aun en
 * cero, para que un mayor con saldo sobre un auxiliar vacío se vea; la apertura no genera líneas en cero. Sin `inventarios.costos.ver` la respuesta
 * se marca `montosReservados`. Corre en la transacción de quien pregunta.
 */
export class ResponderSaldosDeAuxiliaresDeInventarios {
  constructor(private readonly dependencias: DependenciasDeSaldosDeInventarios) {}

  async ejecutar(operador: Operador, pregunta: PreguntaDeSaldos): Promise<SaldosDeAuxiliares> {
    const lineas = [
      ...(await this.delInventario(pregunta.fecha)),
      ...(await this.delPuente(operador, pregunta)),
      ...(await this.deLaEstimacion(pregunta.fecha)),
    ];
    return {
      nombreDelModulo: 'Inventarios',
      lineas: pregunta.proposito === 'apertura' ? lineas.filter(({ montoCentavos }) => montoCentavos !== 0) : lineas,
      pendientes: await this.pendientes(operador, pregunta),
      montosReservados: !(await this.dependencias.permisos.tiene(operador, 'inventarios.costos.ver')),
    };
  }

  private async delInventario(fecha: string): Promise<LineaDeSaldoDeAuxiliar[]> {
    const porTipo = await this.dependencias.lecturas.valorPorTipo(fecha);
    const valores = new Map(porTipo.map(({ tipoDeInventario, centavos }) => [tipoDeInventario, Number(centavos)]));
    return TIPOS_DE_INVENTARIO.map((tipo: TipoDeInventario) =>
      linea({
        rol: 'inventario',
        llave: tipo,
        montoCentavos: valores.get(tipo) ?? 0,
        etiqueta: `Inventario: ${ETIQUETA_DE_TIPO_DE_INVENTARIO[tipo]}`,
      }),
    );
  }

  /** Lo que decide qué compras cuentan al corte, también las anuladas que aún estaban en el mayor (CT-ORI-h). */
  private async corte(operador: Operador, pregunta: PreguntaDeSaldos): Promise<CorteDelPuente> {
    const { carga, inicioContable } = this.dependencias;
    const { fechaDeInicio } = await carga.obtener(operador);
    const contable = await inicioContable.obtener(operador);
    const { fecha: alCorte, comprasReversadasDespues } = pregunta;
    const base = { alCorte, fechaDeInicio, comprasReversadasDespues };
    return contable ? { ...base, inicioContable: contable } : base;
  }

  private async delPuente(operador: Operador, pregunta: PreguntaDeSaldos): Promise<LineaDeSaldoDeAuxiliar[]> {
    const corte = await this.corte(operador, pregunta);
    const montoCentavos = Number(await this.dependencias.lecturas.pendienteEnElPuente(corte));
    const etiqueta = 'Compras de inventario sin recibir';
    return [linea({ rol: 'puente_compras_de_inventario', llave: null, montoCentavos, etiqueta })];
  }

  /** Es una cuenta que resta al activo: su saldo es acreedor. */
  private async deLaEstimacion(fecha: string): Promise<LineaDeSaldoDeAuxiliar[]> {
    const montoCentavos = 0 - Number(await this.dependencias.lecturas.estimacionDeDeterioro(fecha));
    const etiqueta = 'Estimación de deterioro de inventarios';
    return [linea({ rol: 'estimacion_de_deterioro_de_inventarios', llave: null, montoCentavos, etiqueta })];
  }

  private async pendientes(operador: Operador, pregunta: PreguntaDeSaldos): Promise<string[]> {
    const { fecha, diasDeAvisoDelPuente } = pregunta;
    const dias = diasDeAvisoDelPuente ?? DIAS_DE_AVISO_POR_OMISION;
    const atrasadas = await this.dependencias.lecturas.comprasSinRecibir({
      ...(await this.corte(operador, pregunta)),
      // «Más de N días»: la de hace N todavía no.
      emitidasHasta: sumarDias(fecha, -(dias + 1)),
    });
    if (!atrasadas) return [];
    const { cantidad, desde } = atrasadas;
    const [anio, mes, dia] = desde.split('-');
    return [`Compras sin recibir por más de ${dias} días: ${cantidad}, la más antigua del ${dia}/${mes}/${anio}.`];
  }
}
