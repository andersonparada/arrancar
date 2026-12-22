import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { PoliticaDeNotaSinMarca } from '../aplicacion/puertos/aviso-de-nota-sin-marca.js';

export class AvisoDeNotaSinMarcaEnConfiguracion implements PoliticaDeNotaSinMarca {
  private readonly modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();

  async avisa({ cuentaId, empresaId }: Operador): Promise<boolean> {
    if (!(await this.modulosActivos.activosPara(cuentaId)).has('contabilidad')) return false;
    const clave = 'inventarios.recepciones.avisar_nota_sin_marca';
    return configuracion.lector.obtener<boolean>(clave, { cuentaId, empresaId });
  }
}
