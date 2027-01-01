import { duenosDeEmpresas, permisosDeUsuario } from '../../core/autorizacion/contexto.js';
import type { ContextoEmpresa } from '../../core/compartido/aplicacion/contexto-empresa.js';
import { configuracion } from '../../core/configuracion/contexto.js';
import type { PoliticaDeCorrecciones } from '../aplicacion/puertos/entorno-de-correcciones.js';

const destinoDe = ({ empresaId, cuentaId }: ContextoEmpresa) => ({ empresaId, cuentaId });

export class PoliticaDeCorreccionesEnConfiguracion implements PoliticaDeCorrecciones {
  async boletaObligatoria(contexto: ContextoEmpresa): Promise<boolean> {
    const clave = 'produccion.correcciones.foto_de_boleta';
    return (await configuracion.lector.obtener<string>(clave, destinoDe(contexto))) === 'obligatoria';
  }

  /** La misma variable de los ajustes: se lee de core, sin importar Inventarios. */
  laEmpresaDejaAprobarLoPropio(contexto: ContextoEmpresa): Promise<boolean> {
    return configuracion.lector.obtener<boolean>('inventarios.ajustes.aprobar_lo_propio', destinoDe(contexto));
  }

  async esElDueno({ usuarioId, cuentaId }: ContextoEmpresa): Promise<boolean> {
    if (!(await duenosDeEmpresas.elUsuarioPuedeActuarSolo())) return false;
    const { roles, directos } = await permisosDeUsuario.enCuenta(usuarioId, cuentaId);
    const permiso = 'produccion.correcciones-de-peso.aprobar';
    return directos.includes(permiso) || roles.some((rol) => rol.accesoTotal || rol.permisos.includes(permiso));
  }
}
