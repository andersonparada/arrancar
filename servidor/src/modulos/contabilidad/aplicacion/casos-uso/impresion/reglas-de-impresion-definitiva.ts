import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  AperturaSinArmar,
  MesesYaImpresos,
  PuenteDeAperturaSinCuadrar,
} from '../../../dominio/impresion/errores-de-impresion.js';
import { exigirContinuidad } from '../../../dominio/impresion/continuidad-de-impresion.js';
import {
  exigirConfirmarElCierreSinImprimir,
  exigirElAnioAnteriorCerrado,
  exigirEstadosHastaElCierre,
} from '../../../dominio/impresion/impresion-y-cierre.js';
import type { ClaveDePeriodo } from '../../../dominio/periodo.js';
import {
  LIBROS_ACUMULADOS,
  LIBROS_CON_PUENTE_EN_CERO,
  type SolicitudDeLibro,
} from '../../../dominio/impresion/libros.js';
import { exigirMesesCerrados, mesesDeLaSolicitud } from '../../../dominio/impresion/solicitud-de-libro.js';
import { fechasDelRango } from './lector-de-libros.js';
import type { DependenciasDeImpresion } from './dependencias-de-impresion.js';
import { monto } from './formato-de-impresion.js';

type Dependencias = Pick<DependenciasDeImpresion, 'inicios' | 'periodos' | 'impresiones' | 'puente'>;
type ImpresionVigente = Awaited<ReturnType<Dependencias['impresiones']['listar']>>[number];

export interface PedidoEnDefinitivo {
  solicitud: SolicitudDeLibro;
  fechaDeInicio: string;
  /** Quien imprime aceptó que el cierre del año anterior quede en folios posteriores del Diario. */
  confirmaDiarioAntesDelCierre?: boolean;
}

/**
 * Lo que debe cumplirse para imprimir en definitivo: la apertura armada (CT-ORI-i), los meses cerrados, que esos meses no estén ya impresos con folios
 * vigentes en el mismo libro, que sigan el orden cronológico del libro (sin saltar meses sin imprimir) y, en Inventarios y Estados Financieros, la puente de apertura en cero (P-4 = sí).
 */
export class ReglasDeImpresionDefinitiva {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * El período 13 solo está cerrado si el año se cerró (lo garantiza la base), así que basta pedirlo cerrado.
   * @throws AperturaSinArmar, EstadosDelAnioHastaElCierre, EjercicioAnteriorSinCerrarParaImprimir,
   * ConfirmeElDiarioAntesDelCierre, PeriodoSinCerrarParaImprimir, MesesYaImpresos, PuenteDeAperturaSinCuadrar
   */
  async exigir(datos: PedidoEnDefinitivo): Promise<void> {
    const { solicitud, fechaDeInicio } = datos;
    if (await this.aperturaSinArmar()) throw new AperturaSinArmar();
    exigirEstadosHastaElCierre(solicitud);
    const periodos = await this.dependencias.periodos.listar();
    const meses = mesesDeLaSolicitud(solicitud, fechaDeInicio);
    exigirMesesCerrados(meses, periodos);
    // Después de los meses: no se pide confirmar una impresión que de todos modos no saldría.
    exigirElAnioAnteriorCerrado({ ...datos, periodos });
    await this.exigirSinCruce(solicitud);
    const impresos = await this.impresosDelLibro(solicitud);
    this.exigirContinuidad({ solicitud, primeroPedido: meses[0]!, fechaDeInicio, impresos });
    exigirConfirmarElCierreSinImprimir({ ...datos, periodos, impresos });
    await this.exigirPuenteEnCero(solicitud);
  }

  /** Sin armar, a los libros les pueden faltar los saldos iniciales de los módulos. */
  async aperturaSinArmar(): Promise<boolean> {
    const inicio = await this.dependencias.inicios.obtener('compartido');
    return !inicio?.tieneLaAperturaArmada;
  }

  /** El saldo de la puente al fin del rango, o 0 si el libro no lo pide. */
  async saldoDeLaPuente(solicitud: SolicitudDeLibro): Promise<number> {
    if (!LIBROS_CON_PUENTE_EN_CERO.includes(solicitud.libro)) return 0;
    return this.dependencias.puente.alCorte(fechasDelRango(solicitud).hasta);
  }

  /** Los libros acumulados (Estados Financieros) sí pueden repetir meses de una impresión vigente. */
  private async exigirSinCruce(solicitud: SolicitudDeLibro): Promise<void> {
    if (LIBROS_ACUMULADOS.includes(solicitud.libro)) return;
    const cruce = await this.dependencias.impresiones.vigenteQueSeCruza(solicitud);
    if (cruce) throw new MesesYaImpresos(cruce.id);
  }

  /** Las impresiones vigentes del mismo libro. */
  private async impresosDelLibro({ libro }: SolicitudDeLibro): Promise<ImpresionVigente[]> {
    const todas = await this.dependencias.impresiones.listar();
    return todas.filter((i) => i.libro === libro && i.anuladaEn === null);
  }

  /** Inventarios (anual) y los libros acumulados no dependen de los meses de otros; Diario y Mayor se imprimen en orden. */
  private exigirContinuidad(datos: {
    solicitud: SolicitudDeLibro;
    primeroPedido: ClaveDePeriodo;
    fechaDeInicio: string;
    impresos: ImpresionVigente[];
  }): void {
    const { libro } = datos.solicitud;
    if (libro === 'inventarios' || LIBROS_ACUMULADOS.includes(libro)) return;
    exigirContinuidad(datos);
  }

  private async exigirPuenteEnCero(solicitud: SolicitudDeLibro): Promise<void> {
    const saldo = await this.saldoDeLaPuente(solicitud);
    if (saldo !== 0) throw new PuenteDeAperturaSinCuadrar(monto(deCentavos(saldo)));
  }
}
