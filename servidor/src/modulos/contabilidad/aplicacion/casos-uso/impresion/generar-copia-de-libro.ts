import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { SolicitudDeLibro } from '../../../dominio/impresion/libros.js';
import { datosDelPdf, PreparadorDeImpresion, type LibroPreparado } from './preparador-de-impresion.js';
import type { DependenciasDeImpresion } from './dependencias-de-impresion.js';
import { monto } from './formato-de-impresion.js';
import { ReglasDeImpresionDefinitiva } from './reglas-de-impresion-definitiva.js';

const LEYENDA_SIN_APERTURA =
  'La apertura de la contabilidad no está armada: a este libro le pueden faltar los saldos iniciales de los módulos.';

/** El PDF de una copia, con el nombre con que se baja. */
export interface CopiaDeLibro {
  contenido: Buffer;
  nombre: string;
}

/**
 * La copia de un libro (`impresiones.ver`): las mismas hojas con «COPIA — sin validez de folio». No guarda nada ni
 * gasta folios, y se puede sacar de meses abiertos. Con la apertura sin armar, todos llevan su leyenda (CT-ORI-i); ya
 * armada, si la puente de apertura tiene saldo, el Libro de Inventarios y el
 * de Estados Financieros llevan la leyenda con la diferencia (P-4).
 */
export class GenerarCopiaDeLibro {
  private readonly preparador: PreparadorDeImpresion;
  private readonly reglas: ReglasDeImpresionDefinitiva;

  constructor(private readonly dependencias: DependenciasDeImpresion) {
    this.preparador = new PreparadorDeImpresion(dependencias);
    this.reglas = new ReglasDeImpresionDefinitiva(dependencias);
  }

  async ejecutar(operador: Operador, solicitud: SolicitudDeLibro): Promise<CopiaDeLibro> {
    const { libro, leyenda } = await this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      await this.preparador.validar(solicitud);
      return {
        libro: await this.preparador.armar(operador, solicitud),
        leyenda: await this.leyenda(solicitud),
      };
    });
    return this.dibujar(libro, leyenda);
  }

  /** Sin armar, el saldo de la puente es provisional: solo se dice que falta armar. */
  private async leyenda(solicitud: SolicitudDeLibro): Promise<string | null> {
    if (await this.reglas.aperturaSinArmar()) return LEYENDA_SIN_APERTURA;
    return this.leyendaDeLaPuente(solicitud);
  }

  private async leyendaDeLaPuente(solicitud: SolicitudDeLibro): Promise<string | null> {
    const saldo = await this.reglas.saldoDeLaPuente(solicitud);
    if (saldo === 0) return null;
    return `La puente de apertura tiene un saldo de ${monto(deCentavos(saldo))}: el balance de apertura no cuadra.`;
  }

  private async dibujar(libro: LibroPreparado, leyenda: string | null): Promise<CopiaDeLibro> {
    const { solicitud } = libro;
    const contenido = await this.dependencias.generador.generar(
      datosDelPdf(libro, { sello: { tipo: 'copia' }, leyenda }),
    );
    const meses = `${solicitud.desdeMes}-${solicitud.hastaMes}`;
    return { contenido, nombre: `${solicitud.libro}-${solicitud.ejercicio}-meses-${meses}-copia.pdf` };
  }
}
