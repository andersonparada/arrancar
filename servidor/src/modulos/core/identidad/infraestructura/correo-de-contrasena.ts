import { eq } from 'drizzle-orm';
import { empresas } from '../../cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { BandejaDeSalida } from '../../correo/aplicacion/bandeja-de-salida.js';
import { TIPO_DE_AVISO_DE_CONTRASENA } from '../../correo/aplicacion/tipos-de-correo.js';
import { DireccionDeEnvio } from '../../correo/dominio/direccion-de-envio.js';
import type { Operador } from '../../compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { valorDe } from '../../compartido/dominio/objeto-valor.js';
import type { AvisoDeContrasena, CorreoDeContrasena } from '../aplicacion/puertos/aviso-al-propietario.js';
import type { Usuario } from '../dominio/usuario.js';

const PLANTILLAS = {
  recuperacion: {
    asunto: 'Soporte restableció una contraseña de su cuenta',
    mensaje:
      'Soporte restableció la contraseña del usuario {usuario}. Motivo anotado: {motivo}\n\n' +
      'Entre a la aplicación y revise el aviso. Si nadie de la empresa lo pidió, avise de inmediato a quien le ' +
      'instaló la aplicación.',
  },
  restablecida_por_la_empresa: {
    asunto: 'Se restableció su contraseña',
    mensaje:
      'Alguien con acceso total en su cuenta restableció la contraseña del usuario {usuario}. Motivo anotado: ' +
      '{motivo}\n\nSi usted no lo pidió, avise de inmediato a quien le instaló la aplicación.',
  },
  fin_del_alta: {
    asunto: 'Terminó el alta de su cuenta',
    mensaje:
      'El usuario {usuario} cambió la contraseña que le puso soporte y con eso terminó el alta. Desde ahora soporte ' +
      'no crea usuarios, no da permisos y solo puede restablecer la contraseña de quien tiene acceso total, con un ' +
      'aviso como este.\n\n' +
      'Las contraseñas de los demás usuarios dejaron de servir. Entre a la aplicación y revise que conozca a cada ' +
      'persona: no le ponga contraseña a quien no conozca, quítele el acceso.\n\n' +
      'Si nadie de la empresa hizo este cambio, avise de inmediato a quien le instaló la aplicación.',
  },
} as const;

/** La dirección de cada usuario que tenga una a la que se pueda enviar. */
function direccionesDe(usuarios: readonly Usuario[]) {
  return usuarios.flatMap((usuario) => {
    const { id, correo, nombres, apellidos } = usuario.instantanea();
    const direccion = valorDe(correo);
    if (!direccion || !DireccionDeEnvio.esUtilizable(direccion)) return [];
    const persona = { direccion, nombre: `${nombres} ${apellidos}`, origenId: id.valor };
    return [{ ...persona, clase: 'para' as const, origen: 'usuario' as const }];
  });
}

async function nombreDeLaEmpresa(empresaId: string): Promise<string> {
  const [fila] = await transaccionEnCurso()
    .select({ nombre: empresas.nombre })
    .from(empresas)
    .where(eq(empresas.id, empresaId));
  return fila!.nombre;
}

/**
 * El aviso por correo, el único medio que ya está fuera de la aplicación. Sale con la unidad de trabajo y soporte no
 * lo puede cancelar. A quien no tiene una dirección a la que se pueda enviar no le llega: queda dicho en la auditoría.
 */
export class CorreoDeContrasenaEnBandeja implements CorreoDeContrasena {
  constructor(private readonly bandeja: Pick<BandejaDeSalida, 'encolar'>) {}

  async enviar(operador: Operador, aviso: AvisoDeContrasena, usuarios: readonly Usuario[]): Promise<Set<string>> {
    const destinatarios = direccionesDe(usuarios);
    if (destinatarios.length === 0) return new Set();
    const { id, nombreDeUsuario } = aviso.usuario.instantanea();
    await this.bandeja.encolar(operador, {
      tipo: TIPO_DE_AVISO_DE_CONTRASENA,
      origen: { recurso: 'core.usuarios', registroId: id.valor },
      empresa: await nombreDeLaEmpresa(operador.empresaId),
      responderA: null,
      destinatarios,
      plantilla: {
        ...PLANTILLAS[aviso.suceso],
        marcadoresDelAsunto: [],
        marcadoresDelMensaje: ['usuario', 'motivo'],
        valores: { usuario: nombreDeUsuario.valor, motivo: aviso.suceso === 'fin_del_alta' ? '' : aviso.motivo },
      },
      adjunto: null,
    });
    return new Set(destinatarios.map((destinatario) => destinatario.origenId));
  }
}
