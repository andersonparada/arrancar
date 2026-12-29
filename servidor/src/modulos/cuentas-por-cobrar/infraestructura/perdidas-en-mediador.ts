import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/inventarios.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { OrdenesDePerdidas, PerdidaPorRegistrar } from '../aplicacion/puertos/puertos-de-perdidas.js';
import { RequiereInventarios } from '../dominio/errores-de-descarga.js';

const MODULO = 'cuentas-por-cobrar';

async function enviando<T>(tarea: () => Promise<T>): Promise<T> {
  try {
    return await tarea();
  } catch (error) {
    if (error instanceof ModuloNoDisponible) throw new RequiereInventarios();
    throw error;
  }
}

export class OrdenesDePerdidasEnMediador implements OrdenesDePerdidas {
  async registrar(operador: Operador, perdida: PerdidaPorRegistrar): Promise<string[]> {
    const datos = { modulo: MODULO, ...perdida };
    const respuesta = await enviando(() =>
      mediador.enviar(operador, 'inventarios.registrar_perdida_de_devolucion', datos),
    );
    const donde = respuesta.documentos.map(({ numeroDeAjuste }) => numeroDeAjuste).join(', ');
    return [...respuesta.avisos, `Lo perdido quedó en el ajuste ${donde} de Inventarios.`];
  }

  async anular(operador: Operador, pedido: { origenes: string[]; motivo: string }): Promise<void> {
    await enviando(() =>
      mediador.enviar(operador, 'inventarios.anular_perdida_de_devolucion', { modulo: MODULO, ...pedido }),
    );
  }
}
