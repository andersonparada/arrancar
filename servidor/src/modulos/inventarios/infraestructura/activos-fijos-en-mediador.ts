import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/activos-fijos.contratos.js';
import '../../core/contratos/activos-fijos-inventarios.contratos.js';
import '../../core/contratos/inventarios.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type {
  ActivoDeUnaSalida,
  ActivosFijosDeInventarios,
} from '../aplicacion/puertos/activos-fijos-de-inventarios.js';

/** Todo va por el mediador: este módulo no importa nada de Activos fijos y no sabe si está activo salvo por preguntarlo. */
export class ActivosFijosEnMediador implements ActivosFijosDeInventarios {
  private readonly modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();

  async estaActivo({ cuentaId }: Operador): Promise<boolean> {
    return (await this.modulosActivos.activosPara(cuentaId)).has('activos-fijos');
  }

  obtenerActivo(operador: Operador, activoId: string): Promise<ActivoDeUnaSalida | null> {
    return mediador.enviar(operador, 'activos-fijos.obtener_activo', { activoId });
  }

  async recibirCosto(
    operador: Operador,
    datos: {
      activoId: string;
      documentoDeInventarioId: string;
      fecha: string;
      montoCentavos: number;
      claseDeCosto: 'construccion' | 'adquisicion';
    },
  ): Promise<void> {
    await mediador.enviar(operador, 'activos-fijos.recibir_costo_de_inventario', datos);
  }

  avisarSalidaPorAnular(operador: Operador, datos: { documentoId: string; activoId: string }): Promise<void> {
    return mediador.avisar(operador, 'inventarios.salida_por_anular', datos);
  }

  async umbralDeCapitalizacion(operador: Operador): Promise<number | null> {
    try {
      const respuesta = await mediador.enviar(operador, 'activos-fijos.obtener_umbral_de_capitalizacion', {
        empresaId: operador.empresaId,
      });
      return respuesta?.umbralCentavos ?? null;
    } catch (error) {
      if (error instanceof ModuloNoDisponible) return null;
      throw error;
    }
  }
}
