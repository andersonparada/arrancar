import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PreferenciasDeSalidas, ProcedenciaPropuesta } from '../aplicacion/puertos/preferencias-de-salidas.js';
import type { CausaDeDescarte } from '../dominio/descarte.js';

/** Las variables `activos-fijos.bandeja.*` y `activos-fijos.costos.procedencia_propuesta` de la empresa. */
export class PreferenciasDeSalidasEnConfiguracion implements PreferenciasDeSalidas {
  async causaPropuesta(contexto: ContextoEmpresa): Promise<CausaDeDescarte | null> {
    const valor = await this.leer<CausaDeDescarte | 'ninguna'>(
      'activos-fijos.bandeja.causa_al_descartar_compra_anterior',
      contexto,
    );
    return valor === 'ninguna' ? null : valor;
  }

  procedenciaPropuesta(contexto: ContextoEmpresa): Promise<ProcedenciaPropuesta> {
    return this.leer('activos-fijos.costos.procedencia_propuesta', contexto);
  }

  avisaNotaSinMarca(contexto: ContextoEmpresa): Promise<boolean> {
    return this.leer('activos-fijos.bandeja.avisar_nota_sin_marca', contexto);
  }

  avisaNotaDeFacturaCapitalizada(contexto: ContextoEmpresa): Promise<boolean> {
    return this.leer('activos-fijos.bandeja.avisar_nota_de_factura_capitalizada', contexto);
  }

  private leer<T>(clave: string, { cuentaId, empresaId }: ContextoEmpresa): Promise<T> {
    return configuracion.lector.obtener<T>(clave, { cuentaId, empresaId });
  }
}
