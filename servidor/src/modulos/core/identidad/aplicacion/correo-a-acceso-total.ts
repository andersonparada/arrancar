import type { Operador } from '../../compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../compartido/aplicacion/unidad-de-trabajo.js';
import { ErrorEsperado } from '../../compartido/dominio/errores.js';
import { Identificador } from '../../compartido/dominio/identificador.js';
import { valorDe } from '../../compartido/dominio/objeto-valor.js';
import type { BandejaDeSalida, MensajePorEncolar } from '../../correo/aplicacion/bandeja-de-salida.js';
import { MAXIMO_DE_DESTINATARIOS, type DestinatarioPorEncolar } from '../../correo/dominio/destinatarios-de-correo.js';
import { DireccionDeEnvio } from '../../correo/dominio/direccion-de-envio.js';
import type { AvisosDeLaCuenta } from './puertos/avisos-de-la-cuenta.js';
import type { RepositorioUsuarios } from './puertos/repositorio-usuarios.js';

export interface DependenciasDeCorreoAAccesoTotal {
  bandeja: Pick<BandejaDeSalida, 'encolar'>;
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'aislar'>;
  avisos: Pick<AvisosDeLaCuenta, 'conAccesoTotal'>;
  usuarios: Pick<RepositorioUsuarios, 'buscar'>;
}

export type MensajeSinDestinatarios = Omit<MensajePorEncolar, 'destinatarios'>;

export interface PedidoDeCorreo {
  /** Recibe el nombre de usuario de quien hizo lo que se avisa. */
  redactar: (quien: string) => Promise<MensajeSinDestinatarios>;
  /** Quien no necesita enterarse por correo de lo que él mismo hizo. */
  excepto?: string;
  /** Reduce los destinatarios; si no queda ninguno a quien escribirle, va a todos. */
  preferir?: (ids: string[]) => Promise<string[]>;
}

/**
 * Correo a los usuarios activos con acceso total en la cuenta, dentro de la unidad de trabajo en curso. Sin dirección o sin cupo
 * no sale, y nunca impide lo que se está guardando.
 */
export class CorreoAAccesoTotal {
  constructor(private readonly dependencias: DependenciasDeCorreoAAccesoTotal) {}

  async enviar(operador: Operador, pedido: PedidoDeCorreo): Promise<void> {
    const { redactar } = pedido;
    const destinatarios = await this.aQuienes(operador, pedido);
    if (destinatarios.length === 0) return;
    const mensaje = await redactar(await this.quien(operador));
    for (let desde = 0; desde < destinatarios.length; desde += MAXIMO_DE_DESTINATARIOS) {
      await this.enviarTanda(operador, mensaje, destinatarios.slice(desde, desde + MAXIMO_DE_DESTINATARIOS));
    }
  }

  private async aQuienes(operador: Operador, { excepto, preferir }: PedidoDeCorreo) {
    const todos = (await this.dependencias.avisos.conAccesoTotal(operador.cuentaId)).filter((id) => id !== excepto);
    const preferidos = preferir ? await this.direcciones(await preferir(todos)) : [];
    return preferidos.length > 0 ? preferidos : this.direcciones(todos);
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
      if (!usuario?.activo) continue;
      const direccion = valorDe(usuario.correo);
      if (!direccion || !DireccionDeEnvio.esUtilizable(direccion)) continue;
      const nombre = `${usuario.nombres} ${usuario.apellidos}`;
      unicas.set(direccion.toLowerCase(), { direccion, nombre, origenId: id, clase: 'para', origen: 'usuario' });
    }
    return [...unicas.values()];
  }
}
