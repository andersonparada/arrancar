import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularSuministro } from '../aplicacion/casos-uso/suministros/anular-suministro.js';
import { ListarSuministros, ObtenerSuministro } from '../aplicacion/casos-uso/suministros/consultar-suministros.js';
import { RegistrarSuministro } from '../aplicacion/casos-uso/suministros/registrar-suministro.js';
import { SuministrosControlador } from '../http/suministros.controlador.js';
import { rutasSuministros } from '../http/suministros.rutas.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { InventarioDeGanaderiaEnMediador } from '../infraestructura/inventario-de-ganaderia-en-mediador.js';
import { ConsultasSuministrosDrizzle } from '../infraestructura/persistencia/consultas-suministros.drizzle.js';
import { RepositorioLotesDrizzle } from '../infraestructura/persistencia/repositorio-lotes.drizzle.js';
import { RepositorioSuministrosDrizzle } from '../infraestructura/persistencia/repositorio-suministros.drizzle.js';

/** Raíz de composición de los suministros de alimento: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeSuministros() {
  const compartidas = dependenciasCompartidas();
  const dependencias = {
    unidadDeTrabajo: compartidas.unidadDeTrabajo,
    auditoria: compartidas.auditoria,
    reloj: compartidas.reloj,
    repositorio: new RepositorioSuministrosDrizzle(),
    consultas: new ConsultasSuministrosDrizzle(),
    lotes: new RepositorioLotesDrizzle(),
    inventario: new InventarioDeGanaderiaEnMediador(new ModulosActivosDeLaCuentaEnRegistro()),
  };
  const casos = {
    listar: new ListarSuministros(dependencias),
    obtener: new ObtenerSuministro(dependencias),
    registrar: new RegistrarSuministro(dependencias),
    anular: new AnularSuministro(dependencias),
  };
  return rutasSuministros(new SuministrosControlador(casos));
}
