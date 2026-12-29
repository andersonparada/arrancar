import { and, eq, isNull } from 'drizzle-orm';
import type { DocumentosProtegidos } from '../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LectorDeConfiguracion } from '../../core/configuracion/aplicacion/lector-de-configuracion.js';
import type { SolicitudResuelta } from '../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { Mediador } from '../../core/mediador/aplicacion/mediador.js';
import type { AvisoAlDueno, PdfDeFactura, PoliticaDeEnvio } from '../aplicacion/puertos/servicios-del-envio.js';
import { solicitudes } from './persistencia/solicitudes.tablas.js';

export class PoliticaDeEnvioEnConfiguracion implements PoliticaDeEnvio {
  constructor(private readonly lector: Pick<LectorDeConfiguracion, 'obtener'>) {}

  segundosDeEspera(operador: Operador): Promise<number> {
    return this.lector.obtener<number>('facturacion-fel.envio.segundos_de_espera', operador);
  }

  minutosEntreIntentos(operador: Operador): Promise<readonly number[]> {
    return this.lector.obtener<number[]>('facturacion-fel.envio.minutos_entre_intentos', operador);
  }

  minutosAntesDeReenviar(operador: Operador): Promise<number> {
    return this.lector.obtener<number>('facturacion-fel.envio.minutos_antes_de_reenviar', operador);
  }
}

export class AvisoAlDuenoPorMediador implements AvisoAlDueno {
  constructor(private readonly mediador: Pick<Mediador, 'avisar'>) {}

  avisar(operador: Operador, resuelta: SolicitudResuelta): Promise<void> {
    return this.mediador.avisar(operador, 'facturacion-fel.solicitud_resuelta', resuelta);
  }
}

export class PdfDeFacturaProtegido implements PdfDeFactura {
  constructor(private readonly dependencias: { documentos: DocumentosProtegidos; unidadDeTrabajo: UnidadDeTrabajo }) {}

  async guardar(operador: Operador, pdf: Parameters<PdfDeFactura['guardar']>[1]): Promise<void> {
    const { documentos, unidadDeTrabajo } = this.dependencias;
    const revisado = await documentos.revisar(operador, Buffer.from(pdf.contenido), 'factura.pdf');
    await unidadDeTrabajo.ejecutar(operador, async () => {
      const guardado = await documentos.guardarRevisado(operador, revisado, { recursoDueno: pdf.recurso });
      await transaccionEnCurso()
        .update(solicitudes)
        .set({ pdfArchivoId: guardado.id })
        .where(and(eq(solicitudes.id, pdf.solicitudId), isNull(solicitudes.pdfArchivoId)));
    });
  }
}
