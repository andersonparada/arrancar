import { intercambioPorEspecies } from './intercambio-por-especies.js';
import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { opcionesDe } from '../../core/intercambio/aplicacion/columnas.js';
import { crearIntercambio } from '../../core/intercambio/contexto.js';
import { validadorDeZod } from '../../core/intercambio/http/rutas-de-intercambio.js';
import { ActualizarLote } from '../aplicacion/casos-uso/lotes/actualizar-lote.js';
import { AgregarAlLote } from '../aplicacion/casos-uso/lotes/agregar-al-lote.js';
import { CerrarLote } from '../aplicacion/casos-uso/lotes/cerrar-lote.js';
import { CrearLote } from '../aplicacion/casos-uso/lotes/crear-lote.js';
import { EliminarLote } from '../aplicacion/casos-uso/lotes/eliminar-lote.js';
import { ListarLotes } from '../aplicacion/casos-uso/lotes/listar-lotes.js';
import { ObtenerLote } from '../aplicacion/casos-uso/lotes/obtener-lote.js';
import { ReabrirLote } from '../aplicacion/casos-uso/lotes/reabrir-lote.js';
import { SacarDelLote } from '../aplicacion/casos-uso/lotes/sacar-del-lote.js';
import type { LoteDto, SolicitudDeLote } from '../aplicacion/dto/lote.dto.js';
import { columnasDeLotes } from '../http/lotes.columnas.js';
import { LotesControlador } from '../http/lotes.controlador.js';
import { esquemaLote } from '../http/lotes.esquemas-http.js';
import { rutasLotes } from '../http/lotes.rutas.js';
import { ConfiguracionDeGanaderiaEnConfiguracion } from '../infraestructura/configuracion-de-ganaderia-en-configuracion.js';
import { ConsultasLotesDrizzle } from '../infraestructura/persistencia/consultas-lotes.drizzle.js';
import { PertenenciasALotesDrizzle } from '../infraestructura/persistencia/pertenencias-a-lotes.drizzle.js';
import { PermisosDelOperadorEnAutorizacion } from '../infraestructura/permisos-del-operador-en-autorizacion.js';
import { RepositorioInstalacionesDrizzle } from '../infraestructura/persistencia/repositorio-instalaciones.drizzle.js';
import { PesosRecientesDrizzle } from '../infraestructura/persistencia/pesos-recientes.drizzle.js';
import { RepositorioMovimientosDeLoteDrizzle } from '../infraestructura/persistencia/repositorio-movimientos-de-lote.drizzle.js';
import {
  LocalidadesVisiblesDrizzle,
  TercerosDeLaCuentaDrizzle,
} from '../infraestructura/persistencia/referencias-de-establecimientos.drizzle.js';
import { RepositorioRegistrosDiariosDrizzle } from '../infraestructura/persistencia/repositorio-registros-diarios.drizzle.js';
import { RepositorioLotesDrizzle } from '../infraestructura/persistencia/repositorio-lotes.drizzle.js';

const dependenciasDeLotes = () => ({
  unidadDeTrabajo: dependenciasCompartidas().unidadDeTrabajo,
  auditoria: dependenciasCompartidas().auditoria,
  reloj: dependenciasCompartidas().reloj,
  repositorio: new RepositorioLotesDrizzle(),
  consultas: new ConsultasLotesDrizzle(),
  pertenencias: new PertenenciasALotesDrizzle(),
  movimientos: new RepositorioMovimientosDeLoteDrizzle(),
  registros: new RepositorioRegistrosDiariosDrizzle(),
  terceros: new TercerosDeLaCuentaDrizzle(),
  configuracion: new ConfiguracionDeGanaderiaEnConfiguracion(),
  localidades: new LocalidadesVisiblesDrizzle(),
  instalaciones: new RepositorioInstalacionesDrizzle(),
  pesos: new PesosRecientesDrizzle(),
  permisos: new PermisosDelOperadorEnAutorizacion(permisosDeUsuario),
});

type Dependencias = ReturnType<typeof dependenciasDeLotes>;

const casosDeUso = (dependencias: Dependencias) => ({
  listar: new ListarLotes(dependencias),
  obtener: new ObtenerLote(dependencias),
  crear: new CrearLote(dependencias),
  actualizar: new ActualizarLote(dependencias),
  eliminar: new EliminarLote(dependencias),
  cerrar: new CerrarLote(dependencias),
  reabrir: new ReabrirLote(dependencias),
  agregar: new AgregarAlLote(dependencias),
  sacar: new SacarDelLote(dependencias),
});

type Casos = ReturnType<typeof casosDeUso>;

/** Exportar e importar en Excel; cada fila importada pasa por las mismas reglas que el formulario. */
function intercambioDeLotes(casos: Casos, dependencias: Dependencias) {
  const referencias = { fincas: opcionesDe(dependencias.localidades, 'nombre', 'codigo') };
  return intercambioPorEspecies((especies, deLaEmpresa) =>
    crearIntercambio<LoteDto, SolicitudDeLote>({
      nombre: 'Lotes',
      columnas: columnasDeLotes(referencias, especies, deLaEmpresa),
      validar: validadorDeZod(esquemaLote),
      listar: (operador) => casos.listar.ejecutar(operador),
      crear: (operador, solicitud) => casos.crear.ejecutar(operador, solicitud),
    }),
  );
}

/** Raíz de composición de los lotes: el único lugar donde se eligen las implementaciones concretas. */
export function rutasDeLotes() {
  const dependencias = dependenciasDeLotes();
  const casos = casosDeUso(dependencias);
  return rutasLotes(new LotesControlador(casos), intercambioDeLotes(casos, dependencias));
}
