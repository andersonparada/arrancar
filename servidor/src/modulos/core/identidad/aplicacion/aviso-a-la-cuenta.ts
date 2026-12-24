import type { Operador } from '../../compartido/aplicacion/operador.js';
import { Identificador } from '../../compartido/dominio/identificador.js';
import type { Usuario } from '../dominio/usuario.js';
import type { AvisoAlPropietario, AvisoDeContrasena, CorreoDeContrasena } from './puertos/aviso-al-propietario.js';
import type { AvisosDeLaCuenta } from './puertos/avisos-de-la-cuenta.js';
import type { RepositorioUsuarios } from './puertos/repositorio-usuarios.js';

interface Dependencias {
  correo: CorreoDeContrasena;
  avisos: AvisosDeLaCuenta;
  repositorio: Pick<RepositorioUsuarios, 'buscar'>;
}

/**
 * El fin del alta y cada recuperación se avisan a todos los de acceso total de la cuenta, incluido el afectado: por
 * correo y dentro de la aplicación, porque soporte administra el servidor de correo y escribió las direcciones. Lo que
 * la empresa restablece se le avisa solo al afectado, por correo.
 */
export class AvisoALaCuenta implements AvisoAlPropietario {
  constructor(private readonly dependencias: Dependencias) {}

  async avisar(operador: Operador, aviso: AvisoDeContrasena): Promise<boolean> {
    const afectado = aviso.usuario.id.valor;
    const destinatarios =
      aviso.suceso === 'restablecida_por_la_empresa' ? [aviso.usuario] : await this.avisarDentro(operador, aviso);
    const enviados = await this.dependencias.correo.enviar(operador, aviso, destinatarios);
    return enviados.has(afectado);
  }

  private async avisarDentro(operador: Operador, aviso: AvisoDeContrasena): Promise<Usuario[]> {
    const { avisos, repositorio } = this.dependencias;
    const ids = await avisos.conAccesoTotal(operador.cuentaId);
    const sobreUsuarioId = aviso.usuario.id.valor;
    const destinatarios = [...new Set([sobreUsuarioId, ...ids])];
    const nuevo =
      aviso.suceso === 'fin_del_alta'
        ? { suceso: aviso.suceso, sobreUsuarioId, motivo: null }
        : { suceso: 'recuperacion' as const, sobreUsuarioId, motivo: aviso.motivo };
    await avisos.registrar(operador.cuentaId, nuevo, destinatarios);
    const usuarios: Usuario[] = [aviso.usuario];
    for (const id of destinatarios.slice(1)) usuarios.push((await repositorio.buscar(Identificador.desde(id)))!);
    return usuarios;
  }
}
