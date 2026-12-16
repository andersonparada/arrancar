import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticaDeImpresion } from '../aplicacion/dto/impresion.dto.js';
import type { PoliticasDeImpresion } from '../aplicacion/puertos/puertos-de-impresion.js';

/** Lee de la configuración (empresa, instalación o predeterminado) cómo imprime la empresa sus recibos. */
export class PoliticasDeImpresionEnConfiguracion implements PoliticasDeImpresion {
  async paraImprimir({ cuentaId, empresaId }: ContextoEmpresa): Promise<PoliticaDeImpresion> {
    const destino = { cuentaId, empresaId };
    const leer = <T>(clave: string) => configuracion.lector.obtener<T>(`planilla.recibos_pdf.${clave}`, destino);
    return {
      maximoPorSolicitud: await leer<number>('maximo_por_solicitud'),
      permitirSinAprobar: await leer<boolean>('permitir_sin_aprobar'),
      copias: await leer<1 | 2>('copias'),
      mostrarAportesPatronales: await leer<boolean>('mostrar_aportes_patronales'),
      rotuloDeEmbargos: await configuracion.lector.obtener<'generico' | 'concepto'>(
        'planilla.embargos.rotulo_en_boleta',
        destino,
      ),
      leyendaDeConformidad: await leer<string>('leyenda_de_conformidad'),
    };
  }
}
