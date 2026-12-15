import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import '../../core/contratos/empresas.contratos.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { mediador } from '../../core/mediador/contexto.js';
import type {
  CargaInicial,
  EstadoDeLaCarga,
  LectorDeTransito,
  LectorDelMetodoInicial,
  LibroDeComprasActivo,
  PoliticasDeObra,
} from '../aplicacion/puertos/entorno-del-kardex.js';
import type { MetodoDeCosteo } from '../dominio/costeo/tipos.js';

/** La carga inicial va por el mediador: este módulo no importa nada de Empresas. */
export class CargaInicialEnMediador implements CargaInicial {
  obtener(operador: Operador): Promise<EstadoDeLaCarga> {
    return mediador.enviar(operador, 'empresas.obtener_carga_inicial', { empresaId: operador.empresaId });
  }
}

/** Lee `inventarios.costeo.metodo_inicial` de la configuración (empresa, cuenta, instalación o el predeterminado). */
export class MetodoInicialEnConfiguracion implements LectorDelMetodoInicial {
  paraEmpresa({ cuentaId, empresaId }: Operador): Promise<MetodoDeCosteo> {
    return configuracion.lector.obtener<MetodoDeCosteo>('inventarios.costeo.metodo_inicial', { cuentaId, empresaId });
  }
}

/** Lee de la configuración las dos políticas de la salida a obra (U-6). */
export class PoliticasDeObraEnConfiguracion implements PoliticasDeObra {
  exigeUsoDeLaObra({ cuentaId, empresaId }: Operador): Promise<boolean> {
    return configuracion.lector.obtener<boolean>('inventarios.salidas.exigir_uso_de_la_obra', { cuentaId, empresaId });
  }

  avisaEntradasSinDocumento({ cuentaId, empresaId }: Operador): Promise<boolean> {
    return configuracion.lector.obtener<boolean>('inventarios.salidas.avisar_entradas_sin_documento', {
      cuentaId,
      empresaId,
    });
  }
}

/** Lee `inventarios.traslados.con_transito` de la configuración de la empresa (`false` si no se cambió). */
export class TransitoEnConfiguracion implements LectorDeTransito {
  conTransito({ cuentaId, empresaId }: Operador): Promise<boolean> {
    return configuracion.lector.obtener<boolean>('inventarios.traslados.con_transito', { cuentaId, empresaId });
  }
}

/** Lo dicen los módulos activos de la cuenta (los mismos que consulta el mediador). */
export class LibroDeComprasEnModulosActivos implements LibroDeComprasActivo {
  private readonly modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();

  async estaActivo({ cuentaId }: Operador): Promise<boolean> {
    return (await this.modulosActivos.activosPara(cuentaId)).has('libro-de-compras');
  }
}
