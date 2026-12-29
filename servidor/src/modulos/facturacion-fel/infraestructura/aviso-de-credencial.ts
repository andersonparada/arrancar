import { eq, sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../core/base-datos/columnas.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { valorDe } from '../../core/compartido/dominio/objeto-valor.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { BandejaDeSalida } from '../../core/correo/aplicacion/bandeja-de-salida.js';
import { DireccionDeEnvio } from '../../core/correo/dominio/direccion-de-envio.js';
import { CupoDeCorreosAgotado } from '../../core/correo/dominio/errores-de-la-bandeja.js';
import { empresas } from '../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { AvisosDeLaCuentaDrizzle } from '../../core/identidad/infraestructura/persistencia/avisos-de-la-cuenta.drizzle.js';
import { RepositorioUsuariosDrizzle } from '../../core/identidad/infraestructura/persistencia/repositorio-usuarios.drizzle.js';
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
}

/** Correo a quienes tienen acceso total. Sin dirección o sin cupo no sale, y nunca impide guardar la credencial. */
export class AvisoDeCredencialPorCorreo implements AvisoDeCredencial {
  private readonly usuarios = new RepositorioUsuariosDrizzle();

  constructor(private readonly dependencias: Dependencias) {}

  async avisar(operador: Operador, conexion: { id: string; nombre: string }): Promise<void> {
    const ids = await new AvisosDeLaCuentaDrizzle().conAccesoTotal(operador.cuentaId);
    const destinatarios = await this.direcciones(ids);
    if (destinatarios.length === 0) return;
    const { bandeja, unidadDeTrabajo } = this.dependencias;
    const mensaje = {
      tipo: 'facturacion-fel.aviso_de_credencial',
      origen: { recurso: 'facturacion-fel.conexiones', registroId: conexion.id },
      empresa: await this.nombreDeLaEmpresa(),
      responderA: null,
      destinatarios,
      plantilla: { ...PLANTILLA, valores: { usuario: await this.quien(operador), conexion: conexion.nombre } },
      adjunto: null,
    };
    try {
      await unidadDeTrabajo.aislar(() => bandeja.encolar(operador, mensaje));
    } catch (error) {
      if (!(error instanceof CupoDeCorreosAgotado)) throw error;
    }
  }

  private async buscar(id: string) {
    return (await this.usuarios.buscar(Identificador.desde(id)))?.instantanea() ?? null;
  }

  private async quien({ usuarioId }: Operador): Promise<string> {
    return (await this.buscar(usuarioId))?.nombreDeUsuario.valor ?? 'desconocido';
  }

  private async direcciones(ids: readonly string[]) {
    const unicas = new Map<string, { direccion: string; nombre: string; origenId: string }>();
    for (const id of ids) {
      const usuario = await this.buscar(id);
      const direccion = usuario && valorDe(usuario.correo);
      if (!direccion || !DireccionDeEnvio.esUtilizable(direccion)) continue;
      unicas.set(direccion.toLowerCase(), {
        direccion,
        nombre: `${usuario.nombres} ${usuario.apellidos}`,
        origenId: id,
      });
    }
    return [...unicas.values()].map((uno) => ({ ...uno, clase: 'para' as const, origen: 'usuario' as const }));
  }

  private async nombreDeLaEmpresa(): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: empresas.nombre })
      .from(empresas)
      .where(eq(empresas.id, sql`${deLaTransaccion.empresa()}`));
    return fila!.nombre;
  }
}
