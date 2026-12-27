import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import type { Especie } from '../dominio/especies.js';
import { especiesUsables } from '../dominio/habilitacion-de-especies.js';
import { ConfiguracionDeGanaderiaEnConfiguracion } from '../infraestructura/configuracion-de-ganaderia-en-configuracion.js';

type Intercambio = OpcionesDeIntercambio['intercambio'];

/**
 * El Excel de un recurso con especie: la plantilla y la importación ofrecen solo las especies que maneja la empresa;
 * exportar las conoce todas, para escribir también lo que ya estaba guardado. `deLaEmpresa` sirve a quien además decide
 * qué columnas enseñar según lo que la empresa maneja.
 */
export function intercambioPorEspecies(
  construir: (especies?: readonly Especie[], deLaEmpresa?: readonly Especie[]) => Intercambio,
): Intercambio {
  const todas = construir();
  const configuracion = new ConfiguracionDeGanaderiaEnConfiguracion();
  const usables = async (operador: Operador) =>
    especiesUsables(
      await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
        configuracion.especiesHabilitadas(operador),
      ),
    );
  const deLaEmpresa = async (operador: Operador) => {
    const especies = await usables(operador);
    return construir(especies, especies);
  };
  return {
    exportar: async (operador, filtro) => construir(undefined, await usables(operador)).exportar(operador, filtro),
    plantilla: async (operador) => (operador ? (await deLaEmpresa(operador)).plantilla(operador) : todas.plantilla()),
    importar: async (operador, archivo) => (await deLaEmpresa(operador)).importar(operador, archivo),
  };
}
