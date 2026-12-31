import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/facturacion-fel-cambio.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { FormasDeLasConexiones } from '../aplicacion/puertos/cambio-de-certificador.js';

export class FormasDeLasConexionesEnMediador implements FormasDeLasConexiones {
  async de(operador: Operador, conexionId: string) {
    const respuestas = await mediador.preguntarATodos(operador, 'facturacion-fel.formas_de_la_conexion', {
      conexionId,
    });
    return respuestas.flatMap(({ respuesta }) => respuesta);
  }

  async pedidosSinEntregar(operador: Operador, conexionId: string) {
    const respuestas = await mediador.preguntarATodos(operador, 'facturacion-fel.pedidos_sin_entregar', { conexionId });
    return respuestas.reduce((total, { respuesta }) => total + respuesta, 0);
  }

  reemplazada(operador: Operador, cambio: { anteriorId: string; nuevaId: string }): Promise<void> {
    return mediador.avisar(operador, 'facturacion-fel.conexion_reemplazada', cambio);
  }

  abandonada(operador: Operador, cambio: { conexionId: string }): Promise<void> {
    return mediador.avisar(operador, 'facturacion-fel.conexion_abandonada', cambio);
  }
}
