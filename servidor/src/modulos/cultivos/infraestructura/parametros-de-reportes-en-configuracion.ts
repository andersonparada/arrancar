import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ParametrosDeReportes } from '../aplicacion/puertos/reportes.js';
import type { UnidadDeSuperficie } from '../dominio/superficie.js';
import { unidadDeReporte, type UnidadDeReporte } from '../dominio/unidad-de-reporte.js';
import { ConfiguracionDeSuperficiesEnConfiguracion } from './configuracion-de-superficies-en-configuracion.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';

/** Lee de la configuración por niveles lo que los reportes usan (`cultivos.jornales.*` y `cultivos.cosechas.*`). */
export class ParametrosDeReportesEnConfiguracion implements ParametrosDeReportes {
  private readonly superficies = new ConfiguracionDeSuperficiesEnConfiguracion();

  private leer<T>(clave: string, { cuentaId, empresaId }: Operador): Promise<T> {
    return configuracion.lector.obtener<T>(clave, { cuentaId, empresaId });
  }

  async cuotaParaEstimar(operador: Operador): Promise<string> {
    const factor = await this.leer<number>('cultivos.jornales.factor_de_cuotas_patronales', operador);
    if (factor > 0) return String(factor);
    return String(await this.leer<number>('cultivos.jornales.cuotas_de_referencia', operador));
  }

  async umbralDeSubproducto(operador: Operador): Promise<string> {
    return String(await this.leer<number>('cultivos.cosechas.umbral_subproducto_importante', operador));
  }

  avisarProduccionTrasPerdida(operador: Operador): Promise<boolean> {
    return this.leer<boolean>('cultivos.reportes.avisar_produccion_tras_perdida', operador);
  }

  /** La tasa es una sola para todo el sistema: la define Libro de compras y la usan sus libros y Ventas. */
  async tasaDeIva(operador: Operador): Promise<string> {
    return String(await this.leer<number>('libro-de-compras.iva.tasa', operador));
  }

  async pideLaParcela(operador: Operador): Promise<boolean> {
    return (await this.leer<string>('cultivos.cosechas.pedir_parcela', operador)) !== 'no_pedir';
  }

  async usaPlanilla({ cuentaId }: Operador): Promise<boolean> {
    return (await new ModulosActivosDeLaCuentaEnRegistro().activosPara(cuentaId)).has('planilla');
  }

  async unidadDeSuperficie(operador: Operador): Promise<UnidadDeReporte> {
    const [unidad, factores, varas] = await Promise.all([
      this.leer<UnidadDeSuperficie>('parcelas.unidades.unidad_para_mostrar', operador),
      this.superficies.factores(operador),
      this.superficies.varasPorLadoDeCuerda(operador),
    ]);
    return unidadDeReporte(unidad, factores, varas);
  }
}
