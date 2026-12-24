import { eq } from 'drizzle-orm';
import { empresas } from '../../cuentas/infraestructura/persistencia/empresas.tablas.js';
import type { BandejaDeSalida } from '../../correo/aplicacion/bandeja-de-salida.js';
import { TIPO_DE_AVISO_DE_CONTRASENA } from '../../correo/aplicacion/tipos-de-correo.js';
import { DireccionDeEnvio } from '../../correo/dominio/direccion-de-envio.js';
import type { Operador } from '../../compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { valorDe } from '../../compartido/dominio/objeto-valor.js';
import type { AvisoAlPropietario, AvisoDeContrasena } from '../aplicacion/puertos/aviso-al-propietario.js';

const PLANTILLAS = {
  recuperacion: {
    asunto: 'Soporte restableció su contraseña',
    mensaje:
      'Soporte restableció la contraseña del usuario {usuario}. Motivo anotado: {motivo}\n\n' +
      'Si usted no lo pidió, avise de inmediato a quien administra su cuenta.',
  },
  restablecida_por_la_empresa: {
    asunto: 'Se restableció su contraseña',
    mensaje:
      'Alguien con acceso total en su cuenta restableció la contraseña del usuario {usuario}. Motivo anotado: ' +
      '{motivo}\n\nSi usted no lo pidió, avise de inmediato a quien le instaló la aplicación.',
  },
  fin_del_alta: {
    asunto: 'Se cambió su contraseña y terminó el alta de su cuenta',
    mensaje:
      'Se cambió la contraseña del usuario {usuario}. Desde ahora soporte no crea usuarios, no da permisos y solo ' +
      'puede restablecer la contraseña del propietario, con un aviso como este.\n\n' +
      'Las contraseñas de los demás usuarios de su cuenta dejaron de servir: póngales una nueva y revise que ' +
      'conozca a cada uno.\n\n' +
      'Si usted no hizo este cambio, avise de inmediato a quien le instaló la aplicación.',
  },
} as const;

async function nombreDeLaEmpresa(empresaId: string): Promise<string> {
  const [fila] = await transaccionEnCurso()
    .select({ nombre: empresas.nombre })
    .from(empresas)
    .where(eq(empresas.id, empresaId));
  return fila!.nombre;
}

/**
 * Avisa por correo, el único medio que ya está fuera de la aplicación. Sale con la unidad de trabajo y soporte no lo
 * puede cancelar. Sin una dirección a la que se pueda enviar, no avisa: queda dicho en la auditoría.
 */
export class AvisoAlPropietarioPorCorreo implements AvisoAlPropietario {
  constructor(private readonly bandeja: Pick<BandejaDeSalida, 'encolar'>) {}

  async avisar(operador: Operador, aviso: AvisoDeContrasena): Promise<boolean> {
    const { id, correo, nombres, apellidos, nombreDeUsuario } = aviso.usuario.instantanea();
    const direccion = valorDe(correo);
    if (!direccion || !DireccionDeEnvio.esUtilizable(direccion)) return false;
    const plantilla = PLANTILLAS[aviso.suceso];
    await this.bandeja.encolar(operador, {
      tipo: TIPO_DE_AVISO_DE_CONTRASENA,
      origen: { recurso: 'core.usuarios', registroId: id.valor },
      empresa: await nombreDeLaEmpresa(operador.empresaId),
      responderA: null,
      destinatarios: [
        { direccion, nombre: `${nombres} ${apellidos}`, clase: 'para', origen: 'usuario', origenId: id.valor },
      ],
      plantilla: {
        ...plantilla,
        marcadoresDelAsunto: [],
        marcadoresDelMensaje: ['usuario', 'motivo'],
        valores: { usuario: nombreDeUsuario.valor, motivo: aviso.suceso === 'fin_del_alta' ? '' : aviso.motivo },
      },
      adjunto: null,
    });
    return true;
  }
}
