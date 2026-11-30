import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DocumentoImpreso } from '../../../dominio/impresion/documento-impreso.js';
import type { SolicitudDeLibro } from '../../../dominio/impresion/libros.js';
import type { FirmantesDto } from '../../dto/estados.dto.js';
import type { LectorDeLibros } from '../../puertos/puertos-de-impresion.js';
import { documentoDeEstados } from './documento-de-estados.js';
import { documentoDeInventarios } from './documento-de-inventarios.js';
import { documentoDelDiarioDetallado, documentoDelDiarioResumido } from './documento-del-diario.js';
import { documentoDelMayor } from './documento-del-mayor.js';

/** Lo que lleva un libro: sus hojas, el anexo del Diario resumido y los firmantes de los libros que firman. */
export interface ContenidoDelLibro {
  documento: DocumentoImpreso;
  /** El auxiliar de detalle del Diario resumido (CT-P14); nulo en los demás. */
  anexo: DocumentoImpreso | null;
  firmantes: FirmantesDto | null;
}

/** Arma el contenido de cada libro con lo que lee `LectorDeLibros`. */
export class ArmadorDeLibro {
  constructor(private readonly lector: LectorDeLibros) {}

  armar(operador: Operador, solicitud: SolicitudDeLibro): Promise<ContenidoDelLibro> {
    const { libro, ejercicio, desdeMes, hastaMes } = solicitud;
    const rango = { ejercicio, desdeMes, hastaMes };
    if (libro === 'diario') return this.diario(operador, solicitud);
    if (libro === 'mayor') return this.mayor(operador, rango);
    if (libro === 'inventarios') return this.inventarios(operador, ejercicio);
    return this.estados(operador, rango);
  }

  private async diario(operador: Operador, solicitud: SolicitudDeLibro): Promise<ContenidoDelLibro> {
    const { ejercicio, desdeMes, hastaMes } = solicitud;
    const partidas = await this.lector.diario(operador, { ejercicio, desdeMes, hastaMes });
    const datos = { ejercicio, desdeMes, hastaMes, partidas };
    const detallado = documentoDelDiarioDetallado(datos);
    if (solicitud.modo === 'detallado') return { documento: detallado, anexo: null, firmantes: null };
    return { documento: documentoDelDiarioResumido(datos), anexo: detallado, firmantes: null };
  }

  private async mayor(
    operador: Operador,
    rango: { ejercicio: number; desdeMes: number; hastaMes: number },
  ): Promise<ContenidoDelLibro> {
    const cuentas = await this.lector.mayor(operador, rango);
    return { documento: documentoDelMayor({ ...rango, cuentas }), anexo: null, firmantes: null };
  }

  private async inventarios(operador: Operador, ejercicio: number): Promise<ContenidoDelLibro> {
    const libro = await this.lector.inventarios(operador, ejercicio);
    return { documento: documentoDeInventarios(libro), anexo: null, firmantes: libro.firmantes };
  }

  private async estados(
    operador: Operador,
    rango: { ejercicio: number; desdeMes: number; hastaMes: number },
  ): Promise<ContenidoDelLibro> {
    const estados = await this.lector.estados(operador, rango);
    return {
      documento: documentoDeEstados({ ...rango, estados }),
      anexo: null,
      firmantes: estados.balance.firmantes,
    };
  }
}
