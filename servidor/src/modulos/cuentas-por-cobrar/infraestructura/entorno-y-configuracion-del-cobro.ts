import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import '../../core/contratos/libro-de-compras.contratos.js';
import { ModuloNoDisponible } from '../../core/mediador/aplicacion/errores.js';
import { mediador } from '../../core/mediador/contexto.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import type { ConfiguracionDeCobros, EntornoDelCobro } from '../aplicacion/puertos/puertos-de-cobros.js';
import type { TopeDeAjustes } from '../aplicacion/puertos/puertos-de-ajustes.js';
import type { TratamientoDeAnticipos } from '../dominio/cobros/anticipos.js';
import { ReferenciasDeFormaDrizzle } from './persistencia/referencias-de-forma.drizzle.js';
import { funcionesDeEmpresa } from './persistencia/funciones-de-empresa.tablas.js';

/**
 * Lo de la empresa que decide cómo se cobra: si enciende la caja (su fila de funciones; sin fila, apagada), si Bancos
 * está activo en la cuenta y el régimen de IVA del mes que da Libro de compras (sin ese módulo, no es el general).
 */
export class EntornoDelCobroEnElSistema implements EntornoDelCobro {
  private readonly modulosActivos = new ModulosActivosDeLaCuentaEnRegistro();

  async cajaEncendida(): Promise<boolean> {
    const [fila] = await transaccionEnCurso().select({ caja: funcionesDeEmpresa.caja }).from(funcionesDeEmpresa);
    return fila?.caja ?? false;
  }

  async bancosActivo({ cuentaId }: Operador): Promise<boolean> {
    return (await this.modulosActivos.activosPara(cuentaId)).has('bancos');
  }

  inscrita({ empresaId }: Operador): Promise<boolean> {
    return new ReferenciasDeFormaDrizzle().estaInscrita(empresaId);
  }

  async regimenGeneral(operador: Operador, fecha: string): Promise<boolean> {
    try {
      const regimen = await mediador.enviar(operador, 'libro-de-compras.regimen_en_la_fecha', { fecha });
      return regimen?.regimenIva === 'general';
    } catch (error) {
      if (error instanceof ModuloNoDisponible) return false;
      throw error;
    }
  }
}

/** El tope del cobro directo y el tratamiento de anticipos, de la configuración (empresa, instalación, predeterminado). */
export class ConfiguracionDeCobrosEnElSistema implements ConfiguracionDeCobros, TopeDeAjustes {
  async topeDeDiferenciaMenorCentavos({ cuentaId, empresaId }: { cuentaId: string; empresaId: string }) {
    const tope = await configuracion.lector.obtener<number>('cuentas-por-cobrar.ajustes.tope_diferencia_menor', {
      cuentaId,
      empresaId,
    });
    return Math.round(tope * 100);
  }

  async topeDelDirectoCentavos({ cuentaId, empresaId }: Operador): Promise<number> {
    const tope = await configuracion.lector.obtener<number>('cuentas-por-cobrar.cobros.tope_directo', {
      cuentaId,
      empresaId,
    });
    return Math.round(tope * 100);
  }

  anteUnaReapertura({ cuentaId, empresaId }: Operador): Promise<'avisar' | 'bloquear'> {
    return configuracion.lector.obtener('cuentas-por-cobrar.cobros.fecha_anterior_a_una_anulacion', {
      cuentaId,
      empresaId,
    });
  }

  tratamientoDeAnticipos({ cuentaId, empresaId }: Operador): Promise<TratamientoDeAnticipos> {
    return configuracion.lector.obtener<TratamientoDeAnticipos>('libro-de-ventas.anticipos.tratamiento', {
      cuentaId,
      empresaId,
    });
  }
}
