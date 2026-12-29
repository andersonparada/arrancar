import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { ErrorEsperado } from '../../core/compartido/dominio/errores.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { valorDe } from '../../core/compartido/dominio/objeto-valor.js';
import type { BandejaDeSalida, MensajePorEncolar } from '../../core/correo/aplicacion/bandeja-de-salida.js';
import {
  MAXIMO_DE_DESTINATARIOS,
  type DestinatarioPorEncolar,
} from '../../core/correo/dominio/destinatarios-de-correo.js';
import { DireccionDeEnvio } from '../../core/correo/dominio/direccion-de-envio.js';
import type { AvisosDeLaCuenta } from '../../core/identidad/aplicacion/puertos/avisos-de-la-cuenta.js';
import type { RepositorioUsuarios } from '../../core/identidad/aplicacion/puertos/repositorio-usuarios.js';
import type { AvisoDeCredencial } from '../aplicacion/puertos/servicios-de-conexion.js';

const PLANTILLA = {
  asunto: 'Se cambió la credencial de su certificador',
  mensaje:
    'El usuario {usuario} cambió la credencial de la conexión «{conexion}» con el certificador de facturas.\n\n' +
    'Si nadie de la empresa lo pidió, cambie la clave con su certificador y avise a quien le instaló la aplicación.',
  marcadoresDelAsunto: [],
  marcadoresDelMensaje: ['usuario', 'conexion'],
};

interface Dependencias {
  bandeja: Pick<BandejaDeSalida, 'encolar'>;
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'aislar'>;
  avisos: Pick<AvisosDeLaCuenta, 'conAccesoTotal'>;
  usuarios: Pick<RepositorioUsuarios, 'buscar'>;
  nombreDeLaEmpresa: () => Promise<string>;
}

type MensajeSinDestinatarios = Omit<MensajePorEncolar, 'destinatarios'>;

/** Correo a quienes tienen acceso total. Sin dirección o sin cupo no sale, y nunca impide guardar la credencial. */
export class AvisoDeCredencialPorCorreo implements AvisoDeCredencial {
  constructor(private readonly dependencias: Dependencias) {}

  async avisar(operador: Operador, conexion: { id: string; nombre: string }): Promise<void> {
    const ids = await this.dependencias.avisos.conAccesoTotal(operador.cuentaId);
    const destinatarios = await this.direcciones(ids);
    if (destinatarios.length === 0) return;
    const mensaje = await this.mensajeDe(operador, conexion);
    for (let desde = 0; desde < destinatarios.length; desde += MAXIMO_DE_DESTINATARIOS) {
      await this.enviarTanda(operador, mensaje, destinatarios.slice(desde, desde + MAXIMO_DE_DESTINATARIOS));
    }
  }

  private async mensajeDe(
    operador: Operador,
    { id, nombre }: { id: string; nombre: string },
  ): Promise<MensajeSinDestinatarios> {
    return {
      tipo: 'facturacion-fel.aviso_de_credencial',
      origen: { recurso: 'facturacion-fel.conexiones', registroId: id },
      empresa: await this.dependencias.nombreDeLaEmpresa(),
      responderA: null,
      plantilla: { ...PLANTILLA, valores: { usuario: await this.quien(operador), conexion: nombre } },
      adjunto: null,
    };
  }

  /** Si la tanda no cabe en el cupo, va de uno en uno: el tope de una dirección no calla a las demás. */
  private async enviarTanda(
    operador: Operador,
    mensaje: MensajeSinDestinatarios,
    destinatarios: readonly DestinatarioPorEncolar[],
  ): Promise<void> {
    if (await this.encolar(operador, { ...mensaje, destinatarios })) return;
    if (destinatarios.length === 1) return;
    for (const uno of destinatarios) await this.enviarTanda(operador, mensaje, [uno]);
  }

  /** @returns si entró en la bandeja; en un punto de guardado, para que el rechazo no deshaga el cambio. */
  private async encolar(operador: Operador, mensaje: MensajePorEncolar): Promise<boolean> {
    const { bandeja, unidadDeTrabajo } = this.dependencias;
    try {
      await unidadDeTrabajo.aislar(() => bandeja.encolar(operador, mensaje));
      return true;
    } catch (error) {
      if (error instanceof ErrorEsperado) return false;
      throw error;
    }
  }

  private async buscar(id: string) {
    return (await this.dependencias.usuarios.buscar(Identificador.desde(id)))?.instantanea() ?? null;
  }

  private async quien({ usuarioId }: Operador): Promise<string> {
    return (await this.buscar(usuarioId))?.nombreDeUsuario.valor ?? 'desconocido';
  }

  private async direcciones(ids: readonly string[]): Promise<DestinatarioPorEncolar[]> {
    const unicas = new Map<string, DestinatarioPorEncolar>();
    for (const id of ids) {
      const usuario = await this.buscar(id);
      const direccion = usuario && valorDe(usuario.correo);
      if (!direccion || !DireccionDeEnvio.esUtilizable(direccion)) continue;
      const nombre = `${usuario.nombres} ${usuario.apellidos}`;
      unicas.set(direccion.toLowerCase(), { direccion, nombre, origenId: id, clase: 'para', origen: 'usuario' });
    }
    return [...unicas.values()];
  }
}
