import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { MesesYaImpresos, PuenteDeAperturaSinCuadrar } from '../../../dominio/impresion/errores-de-impresion.js';
import { exigirContinuidad } from '../../../dominio/impresion/continuidad-de-impresion.js';
import type { ClaveDePeriodo } from '../../../dominio/periodo.js';
import { LIBROS_CON_PUENTE_EN_CERO, type SolicitudDeLibro } from '../../../dominio/impresion/libros.js';
import { exigirMesesCerrados, mesesDeLaSolicitud } from '../../../dominio/impresion/solicitud-de-libro.js';
import { fechasDelRango } from './lector-de-libros.js';
import type { DependenciasDeImpresion } from './dependencias-de-impresion.js';
import { monto } from './formato-de-impresion.js';

type Dependencias = Pick<DependenciasDeImpresion, 'periodos' | 'impresiones' | 'puente'>;

/**
 * Lo que debe cumplirse para imprimir en definitivo: los meses cerrados, que esos meses no estén ya impresos con folios
 * vigentes en el mismo libro, que sigan el orden cronológico del libro (sin saltar meses sin imprimir) y, en Inventarios y Estados Financieros, la puente de apertura en cero (P-4 = sí).
 */
export class ReglasDeImpresionDefinitiva {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws PeriodoSinCerrarParaImprimir, MesesYaImpresos, PuenteDeAperturaSinCuadrar */
  async exigir(datos: { solicitud: SolicitudDeLibro; fechaDeInicio: string }): Promise<void> {
    const { solicitud, fechaDeInicio } = datos;
    const meses = mesesDeLaSolicitud(solicitud, fechaDeInicio);
    exigirMesesCerrados(meses, await this.dependencias.periodos.listar());
    const cruce = await this.dependencias.impresiones.vigenteQueSeCruza(solicitud);
    if (cruce) throw new MesesYaImpresos(cruce.id);
    await this.exigirContinuidad({ solicitud, primeroPedido: meses[0]!, fechaDeInicio });
    await this.exigirPuenteEnCero(solicitud);
  }

  /** El saldo de la puente al fin del rango, o 0 si el libro no lo pide. */
  async saldoDeLaPuente(solicitud: SolicitudDeLibro): Promise<number> {
    if (!LIBROS_CON_PUENTE_EN_CERO.includes(solicitud.libro)) return 0;
    return this.dependencias.puente.alCorte(fechasDelRango(solicitud).hasta);
  }

  /** El Libro de Inventarios es anual y no depende de los meses de otros; los demás se imprimen en orden. */
  private async exigirContinuidad(datos: {
    solicitud: SolicitudDeLibro;
    primeroPedido: ClaveDePeriodo;
    fechaDeInicio: string;
  }): Promise<void> {
    const { solicitud, primeroPedido, fechaDeInicio } = datos;
    if (solicitud.libro === 'inventarios') return;
    const vigentes = await this.dependencias.impresiones.listar();
    const impresos = vigentes.filter((i) => i.libro === solicitud.libro && i.anuladaEn === null);
    exigirContinuidad({ primeroPedido, impresos, fechaDeInicio });
  }

  private async exigirPuenteEnCero(solicitud: SolicitudDeLibro): Promise<void> {
    const saldo = await this.saldoDeLaPuente(solicitud);
    if (saldo !== 0) throw new PuenteDeAperturaSinCuadrar(monto(deCentavos(saldo)));
  }
}
