import { permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import { dependenciasCompartidas } from '../../core/compartido/infraestructura/dependencias-compartidas.js';
import { ListarCajasParaAsignar } from '../aplicacion/casos-uso/accesos-a-cajas/listar-cajas-para-asignar.js';
import { ListarUsuariosDeCaja } from '../aplicacion/casos-uso/accesos-a-cajas/listar-usuarios-de-caja.js';
import { ListarUsuariosParaAccesos } from '../aplicacion/casos-uso/accesos-a-cajas/listar-usuarios-para-accesos.js';
import { ObtenerAvisosDeAccesos } from '../aplicacion/casos-uso/accesos-a-cajas/obtener-avisos-de-accesos.js';
import { BodegasDeLasCajasDrizzle } from '../infraestructura/persistencia/bodegas-de-las-cajas.drizzle.js';
import { ObtenerAccesosDeUsuario } from '../aplicacion/casos-uso/accesos-a-cajas/obtener-accesos-de-usuario.js';
import { ReemplazarAccesosDeUsuario } from '../aplicacion/casos-uso/accesos-a-cajas/reemplazar-accesos-de-usuario.js';
import { AccesosACajasControlador } from '../http/accesos-a-cajas.controlador.js';
import { rutasAccesosACajas } from '../http/accesos-a-cajas.rutas.js';
import { AsignacionesDeCajasDrizzle } from '../infraestructura/persistencia/asignaciones-de-cajas.drizzle.js';
import { ConsultasDeAccesosACajasDrizzle } from '../infraestructura/persistencia/consultas-de-accesos-a-cajas.drizzle.js';
import { ConsultasDeCajasDrizzle } from '../infraestructura/persistencia/consultas-de-cajas.drizzle.js';
import { guardiaDeFunciones } from './funciones.js';

/** Raíz de composición de la ventana de accesos a cajas. */
export function rutasDeAccesosACajas() {
  const guardia = guardiaDeFunciones();
  const { auditoria } = dependenciasCompartidas();
  const dependencias = {
    guardia,
    auditoria,
    consultas: new ConsultasDeCajasDrizzle(),
    asignaciones: new AsignacionesDeCajasDrizzle(),
    permisosDeUsuario,
  };
  return rutasAccesosACajas(
    new AccesosACajasControlador({
      listarCajas: new ListarCajasParaAsignar(dependencias),
      listarUsuarios: new ListarUsuariosParaAccesos(dependencias),
      obtenerAccesos: new ObtenerAccesosDeUsuario(dependencias),
      reemplazarAccesos: new ReemplazarAccesosDeUsuario(dependencias),
      avisos: new ObtenerAvisosDeAccesos({ guardia, permisosDeUsuario, bodegas: new BodegasDeLasCajasDrizzle() }),
      listarUsuariosDeCaja: new ListarUsuariosDeCaja({
        guardia,
        consultas: dependencias.consultas,
        accesos: new ConsultasDeAccesosACajasDrizzle(),
      }),
    }),
  );
}
