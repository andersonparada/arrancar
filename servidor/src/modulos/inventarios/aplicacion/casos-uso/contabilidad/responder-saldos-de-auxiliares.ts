import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  LineaDeSaldoDeAuxiliar,
  PropositoDeSaldos,
  SaldosDeAuxiliares,
} from '../../../../core/contratos/contabilidad.contratos.js';
import { sumarDias } from '../../../dominio/fechas.js';
import { corteDelPuente } from './corte-del-puente.js';
import {
  ETIQUETA_DE_TIPO_DE_INVENTARIO,
  TIPOS_DE_INVENTARIO,
  type TipoDeInventario,
} from '../../../dominio/tipos-de-inventario.js';
import type { CargaInicial } from '../../puertos/entorno-del-kardex.js';
import type { FechaDeInicioContable } from '../../puertos/fecha-de-inicio-contable.js';
import type { LecturasParaContabilidad } from '../../puertos/lecturas-para-contabilidad.js';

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
      ...(await this.delPorFacturar(pregunta.fecha)),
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

  private async delPuente(operador: Operador, pregunta: PreguntaDeSaldos): Promise<LineaDeSaldoDeAuxiliar[]> {
    const corte = await corteDelPuente(this.dependencias, operador, pregunta);
    const montoCentavos = Number(await this.dependencias.lecturas.pendienteEnElPuente(corte));
    const etiqueta = 'Compras de inventario sin recibir';
    return [linea({ rol: 'puente_compras_de_inventario', llave: null, montoCentavos, etiqueta })];
  }

  /**
   * Lo que se debe por «Me llegó», por proveedor (entradas − devoluciones − ligas − bajas), con saldo acreedor. Quien
   * no lo usa no recibe ninguna línea.
   */
  private async delPorFacturar(fecha: string): Promise<LineaDeSaldoDeAuxiliar[]> {
    const porTercero = new Map<string, bigint>();
    for (const { terceroId, centavos } of await this.dependencias.lecturas.porFacturarAl(fecha))
      porTercero.set(terceroId, (porTercero.get(terceroId) ?? 0n) + centavos);
    return [...porTercero].map(([terceroId, centavos]) => ({
      rol: 'mercaderia_recibida_por_facturar' as const,
      llave: null,
      terceroId,
      montoCentavos: 0 - Number(centavos),
      etiqueta: 'Mercadería recibida por facturar',
    }));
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
      ...(await corteDelPuente(this.dependencias, operador, pregunta)),
      // «Más de N días»: la de hace N todavía no.
      emitidasHasta: sumarDias(fecha, -(dias + 1)),
    });
    if (!atrasadas) return [];
    const { cantidad, desde } = atrasadas;
    const [anio, mes, dia] = desde.split('-');
    return [`Compras sin recibir por más de ${dias} días: ${cantidad}, la más antigua del ${dia}/${mes}/${anio}.`];
  }
}
