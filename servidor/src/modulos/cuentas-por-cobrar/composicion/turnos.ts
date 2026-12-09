import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { AbrirTurno } from '../aplicacion/casos-uso/turnos/abrir-turno.js';
import { ListarTurnos } from '../aplicacion/casos-uso/turnos/listar-turnos.js';
import { ObtenerTurno } from '../aplicacion/casos-uso/turnos/obtener-turno.js';
import { TurnosControlador } from '../http/turnos.controlador.js';
import { rutasTurnos } from '../http/turnos.rutas.js';
import { FuncionesDeEmpresaDrizzle } from '../infraestructura/persistencia/funciones-de-empresa.drizzle.js';
import { ModulosActivosDeLaCuentaEnRegistro } from '../../core/mediador/infraestructura/modulos-activos-de-la-cuenta-en-registro.js';
import { AutorizacionesDeTurnoDrizzle } from '../infraestructura/persistencia/autorizaciones-de-turno.drizzle.js';
import { ConsultasDeAccesosACajasDrizzle } from '../infraestructura/persistencia/consultas-de-accesos-a-cajas.drizzle.js';
import { ConsultasDeTurnosDrizzle } from '../infraestructura/persistencia/consultas-de-turnos.drizzle.js';
import { RepositorioDeCajasDrizzle } from '../infraestructura/persistencia/repositorio-de-cajas.drizzle.js';
import { RepositorioDeTurnosDrizzle } from '../infraestructura/persistencia/repositorio-de-turnos.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

/** Raíz de composición de los turnos de caja. */
export function rutasDeTurnos() {
  const guardia = guardiaDeFunciones();
  const { reloj, correlativos } = dependenciasCompartidas();
  const consultas = new ConsultasDeTurnosDrizzle();
  const abrir = new AbrirTurno({
    guardia,
    reloj,
    correlativos,
    permisosDeUsuario,
    funciones: new FuncionesDeEmpresaDrizzle(new ModulosActivosDeLaCuentaEnRegistro()),
    cajas: new RepositorioDeCajasDrizzle(),
    turnos: new RepositorioDeTurnosDrizzle(),
    consultas,
    accesos: new ConsultasDeAccesosACajasDrizzle(),
    autorizaciones: new AutorizacionesDeTurnoDrizzle(),
  });
  const lectura = { guardia, consultas };
  const casos = { abrir, listar: new ListarTurnos(lectura), obtener: new ObtenerTurno(lectura) };
  return rutasTurnos(new TurnosControlador(casos));
}
