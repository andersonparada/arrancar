import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { OpcionesDeIntercambio } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import type { Especie } from '../dominio/especies.js';
import { especiesUsables } from '../dominio/habilitacion-de-especies.js';
import { ConfiguracionDeGanaderiaEnConfiguracion } from '../infraestructura/configuracion-de-ganaderia-en-configuracion.js';

type Intercambio = OpcionesDeIntercambio['intercambio'];

/**
 * El Excel de un recurso con especie: la plantilla y la importación ofrecen solo las especies que maneja la empresa;
 * exportar las conoce todas, para escribir también lo que ya estaba guardado.
 */
export function intercambioPorEspecies(construir: (especies?: readonly Especie[]) => Intercambio): Intercambio {
  const todas = construir();
  const configuracion = new ConfiguracionDeGanaderiaEnConfiguracion();
  const deLaEmpresa = async (operador: Operador) => {
    const habilitadas = await dependenciasCompartidas().unidadDeTrabajo.ejecutar(operador, () =>
      configuracion.especiesHabilitadas(operador),
    );
    return construir(especiesUsables(habilitadas));
  };
  return {
    exportar: (operador, filtro) => todas.exportar(operador, filtro),
    plantilla: async (operador) => (operador ? (await deLaEmpresa(operador)).plantilla(operador) : todas.plantilla()),
    importar: async (operador, archivo) => (await deLaEmpresa(operador)).importar(operador, archivo),
  };
}
