import type { AlcanceDeConteo } from '../dominio/conteo.js';
import type { TopesDeIndicadores } from '../dominio/indicadores-por-finca.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { ConfiguracionDeGanaderia } from '../aplicacion/puertos/configuracion-de-ganaderia.js';
import type { Especie, ParametrosDeEspecie } from '../dominio/especies.js';
import type { ValoresPorEspecie } from '../dominio/parametros-de-especie.js';
import { TOPES_POR_OMISION, type TopeDeMortalidad } from '../dominio/tope-de-mortalidad.js';

/** La clave de configuración de cada parámetro por especie (los que el sistema no usa no se configuran). */
const CLAVES_DE_PARAMETROS: Readonly<Partial<Record<keyof ParametrosDeEspecie, string>>> = {
  diasDeGestacion: 'ganaderia.reproduccion.dias_de_gestacion',
  diasMinimosEntrePartos: 'ganaderia.reproduccion.dias_minimos_entre_partos',
  diasParaDiagnostico: 'ganaderia.reproduccion.dias_para_diagnostico',
  diasAntesDelPartoParaSecar: 'ganaderia.reproduccion.dias_antes_del_parto_para_secar',
  diasDeDestete: 'ganaderia.categorias.dias_de_destete',
  mesesHembraDeReemplazo: 'ganaderia.categorias.meses_hembra_de_reemplazo',
  mesesMachoReproductor: 'ganaderia.categorias.meses_macho_reproductor',
  mesesDeAdulto: 'ganaderia.categorias.meses_de_adulto',
};

/** Lee de la configuración por niveles (empresa, instalación) lo que Ganadería necesita. */
export class ConfiguracionDeGanaderiaEnConfiguracion implements ConfiguracionDeGanaderia {
  especiesHabilitadas({ cuentaId, empresaId }: Operador): Promise<Especie[]> {
    return configuracion.lector.obtener<Especie[]>('ganaderia.especies.habilitadas', { cuentaId, empresaId });
  }

  async parametro({ cuentaId, empresaId }: Operador, clave: keyof ParametrosDeEspecie): Promise<ValoresPorEspecie> {
    const claveDeConfiguracion = CLAVES_DE_PARAMETROS[clave];
    if (!claveDeConfiguracion) return {};
    return configuracion.lector.obtener<ValoresPorEspecie>(claveDeConfiguracion, { cuentaId, empresaId });
  }

  async topeDeMortalidad({ cuentaId, empresaId }: Operador, especie: Especie): Promise<TopeDeMortalidad> {
    const leer = (nombre: string) =>
      configuracion.lector.obtener<ValoresPorEspecie>(`ganaderia.lotes.mortalidad_sin_causa_${nombre}`, {
        cuentaId,
        empresaId,
      });
    const porOmision = TOPES_POR_OMISION[especie] ?? { porcentaje: 0, cabezas: 0 };
    const porcentajes = await leer('porcentaje');
    const cabezas = await leer('cabezas');
    return {
      porcentaje: porcentajes[especie] ?? porOmision.porcentaje,
      cabezas: cabezas[especie] ?? porOmision.cabezas,
    };
  }

  alcancePredeterminadoDeConteo({ cuentaId, empresaId }: Operador): Promise<AlcanceDeConteo> {
    return configuracion.lector.obtener<AlcanceDeConteo>('ganaderia.conteos.alcance_predeterminado', {
      cuentaId,
      empresaId,
    });
  }

  potreroObligatorio({ cuentaId, empresaId }: Operador): Promise<boolean> {
    return configuracion.lector.obtener<boolean>('ganaderia.ubicacion.potrero_obligatorio', { cuentaId, empresaId });
  }

  kgPorUnidadAnimal({ cuentaId, empresaId }: Operador): Promise<number> {
    return configuracion.lector.obtener<number>('ganaderia.carga.kg_por_unidad_animal', { cuentaId, empresaId });
  }

  mesesExtraParaVientre({ cuentaId, empresaId }: Operador): Promise<number> {
    return configuracion.lector.obtener<number>('ganaderia.indicadores.meses_extra_para_vientre', {
      cuentaId,
      empresaId,
    });
  }

  incluirEnSociedadEnIndicadores({ cuentaId, empresaId }: Operador): Promise<boolean> {
    return configuracion.lector.obtener<boolean>('ganaderia.indicadores.incluir_en_sociedad', { cuentaId, empresaId });
  }

  async topesDeIndicadores({ cuentaId, empresaId }: Operador): Promise<TopesDeIndicadores> {
    const leer = (clave: string) => configuracion.lector.obtener<number>(clave, { cuentaId, empresaId });
    const diasMaximosDeIntervalo = await leer('ganaderia.indicadores.dias_maximos_de_intervalo');
    const diasMaximosAbiertos = await leer('ganaderia.indicadores.dias_maximos_abiertos');
    const diasDeAlerta = await leer('ganaderia.indicadores.dias_abiertos_alerta');
    return { diasMaximosDeIntervalo, diasMaximosAbiertos, diasDeAlerta };
  }

  toleranciaDeEdadEnMeses({ cuentaId, empresaId }: Operador): Promise<number> {
    return configuracion.lector.obtener<number>('ganaderia.cierre.tolerancia_de_edad_meses', { cuentaId, empresaId });
  }
}
