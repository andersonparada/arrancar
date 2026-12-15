import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/multimoneda.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { LetrasDeMoneda } from '../../core/compartido/dominio/monto-en-letras.js';
import { listarMonedas, tiposDeCambio } from '../../core/monedas/contexto.js';
import type { TipoVigente } from '../../core/monedas/dominio/tipo-vigente.js';
import type {
  LetrasDeLasMonedas,
  MonedasDelSaldo,
  TiposDeCambioPorPagar,
} from '../aplicacion/puertos/puertos-de-moneda.js';

export const CONFIRMAR_TIPO_ANTERIOR = 'cuentas-por-pagar.tipos_de_cambio.pedir_confirmacion_del_tipo_anterior';
export const TARJETA_EN_QUETZALES = 'cuentas-por-pagar.pagos.tarjeta_en_quetzales_con_deuda_extranjera';
export const AVISAR_CORTE = 'multimoneda.saldos_iniciales.avisar_corte_a_mitad_de_mes';

/**
 * Las monedas disponibles las dice Multimoneda (orden `multimoneda.monedas_disponibles`): Cuentas por pagar no lo
 * importa. Con el módulo inactivo en la cuenta no hay monedas extranjeras.
 */
export class MonedasEnMediador implements MonedasDelSaldo {
  async disponibles(operador: Operador): Promise<string[]> {
    try {
      const { monedas } = await mediador.enviar(operador, 'multimoneda.monedas_disponibles', {});
      return monedas.map((moneda) => moneda.codigo);
    } catch (error) {
      if (error instanceof ModuloNoDisponible) return [];
      throw error;
    }
  }
}

/** El servicio `tiposDeCambio` del núcleo (uno solo para todo el servidor). */
export class TiposDeCambioEnElNucleo implements TiposDeCambioPorPagar {
  vigente(moneda: string, fecha: string): Promise<TipoVigente> {
    return tiposDeCambio.vigente(moneda, fecha);
  }

  pideConfirmarElTipoAnterior({ cuentaId, empresaId }: ContextoEmpresa): Promise<boolean> {
    return configuracion.lector.obtener<boolean>(CONFIRMAR_TIPO_ANTERIOR, { cuentaId, empresaId });
  }

  permiteTarjetaEnQuetzalesConDeudaExtranjera({ cuentaId, empresaId }: ContextoEmpresa): Promise<boolean> {
    return configuracion.lector.obtener<boolean>(TARJETA_EN_QUETZALES, { cuentaId, empresaId });
  }

  avisaCorteQueNoEsFinDeMes({ cuentaId, empresaId }: ContextoEmpresa): Promise<boolean> {
    return configuracion.lector.obtener<boolean>(AVISAR_CORTE, { cuentaId, empresaId });
  }
}

/** Las letras de cada moneda del catálogo del núcleo (`core.monedas`), sin seguridad por empresa. */
export class LetrasEnElNucleo implements LetrasDeLasMonedas {
  async de(moneda: string): Promise<LetrasDeMoneda | null> {
    const encontrada = (await listarMonedas.ejecutar()).find(({ codigo }) => codigo === moneda);
    return encontrada?.letrasSingular && encontrada.letrasPlural
      ? { singular: encontrada.letrasSingular, plural: encontrada.letrasPlural }
      : null;
  }
}
