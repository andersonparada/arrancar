import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AnularArqueo } from '../aplicacion/casos-uso/arqueos/anular-arqueo.js';
import { ListarArqueos } from '../aplicacion/casos-uso/arqueos/listar-arqueos.js';
import { ObtenerArqueo } from '../aplicacion/casos-uso/arqueos/obtener-arqueo.js';
import { ObtenerResumenDelTurno } from '../aplicacion/casos-uso/arqueos/obtener-resumen-del-turno.js';
import { RegistrarArqueo } from '../aplicacion/casos-uso/arqueos/registrar-arqueo.js';
import { CerrarTurno } from '../aplicacion/casos-uso/turnos/cerrar-turno.js';
import { ReabrirTurno } from '../aplicacion/casos-uso/turnos/reabrir-turno.js';
import { ArqueosControlador } from '../http/arqueos.controlador.js';
import { rutasArqueos } from '../http/arqueos.rutas.js';
import { ControlesDeCajaEnConfiguracion } from '../infraestructura/controles-de-caja.configuracion.js';
import { AutorizacionesDeCajaDrizzle } from '../infraestructura/persistencia/autorizaciones-de-caja.drizzle.js';
import { ConsultasDeAccesosACajasDrizzle } from '../infraestructura/persistencia/consultas-de-accesos-a-cajas.drizzle.js';
import { ConsultasDeArqueosDrizzle } from '../infraestructura/persistencia/consultas-de-arqueos.drizzle.js';
import { ConsultasDeTurnosDrizzle } from '../infraestructura/persistencia/consultas-de-turnos.drizzle.js';
import { PartidasDelTurnoDrizzle } from '../infraestructura/persistencia/partidas-del-turno.drizzle.js';
import { RepositorioDeArqueosDrizzle } from '../infraestructura/persistencia/repositorio-de-arqueos.drizzle.js';
import { RepositorioDeTurnosDrizzle } from '../infraestructura/persistencia/repositorio-de-turnos.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

const dependenciasDeArqueos = () => ({
  guardia: guardiaDeFunciones(),
  auditoria: dependenciasCompartidas().auditoria,
  permisosDeUsuario,
  turnos: new RepositorioDeTurnosDrizzle(),
  consultasDeTurnos: new ConsultasDeTurnosDrizzle(),
  arqueos: new RepositorioDeArqueosDrizzle(),
  consultas: new ConsultasDeArqueosDrizzle(),
  partidas: new PartidasDelTurnoDrizzle(),
  controles: new ControlesDeCajaEnConfiguracion(),
  accesos: new ConsultasDeAccesosACajasDrizzle(),
  autorizaciones: new AutorizacionesDeCajaDrizzle(),
});

const casosDeUso = (dependencias: ReturnType<typeof dependenciasDeArqueos>) => ({
  listar: new ListarArqueos(dependencias),
  obtener: new ObtenerArqueo(dependencias),
  registrar: new RegistrarArqueo(dependencias),
  anular: new AnularArqueo(dependencias),
  resumen: new ObtenerResumenDelTurno(dependencias),
  cerrar: new CerrarTurno(dependencias),
  reabrir: new ReabrirTurno(dependencias),
});

/** Raíz de composición de los arqueos y del cierre y la reapertura de los turnos. */
export function rutasDeArqueos() {
  return rutasArqueos(new ArqueosControlador(casosDeUso(dependenciasDeArqueos())));
}
