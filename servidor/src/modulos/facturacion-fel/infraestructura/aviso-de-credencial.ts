import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import {
  CorreoAAccesoTotal,
  type DependenciasDeCorreoAAccesoTotal,
} from '../../core/identidad/aplicacion/correo-a-acceso-total.js';
import type { AvisoDeCredencial } from '../aplicacion/puertos/servicios-de-conexion.js';

const PLANTILLA = {
  asunto: 'Se cambió la credencial de su certificador',
  mensaje:
    'El usuario {usuario} cambió la credencial de la conexión «{conexion}» con el certificador de facturas.\n\n' +
    'Si nadie de la empresa lo pidió, cambie la clave con su certificador y avise a quien le instaló la aplicación.',
  marcadoresDelAsunto: [],
  marcadoresDelMensaje: ['usuario', 'conexion'],
};

type Dependencias = DependenciasDeCorreoAAccesoTotal & { nombreDeLaEmpresa: () => Promise<string> };

/** Correo a quienes tienen acceso total. Sin dirección o sin cupo no sale, y nunca impide guardar la credencial. */
export class AvisoDeCredencialPorCorreo implements AvisoDeCredencial {
  private readonly correo: CorreoAAccesoTotal;

  constructor(private readonly dependencias: Dependencias) {
    this.correo = new CorreoAAccesoTotal(dependencias);
  }

  avisar(operador: Operador, { id, nombre }: { id: string; nombre: string }): Promise<void> {
    return this.correo.enviar(operador, {
      redactar: async (usuario) => ({
        tipo: 'facturacion-fel.aviso_de_credencial',
        origen: { recurso: 'facturacion-fel.conexiones', registroId: id },
        empresa: await this.dependencias.nombreDeLaEmpresa(),
        responderA: null,
        plantilla: { ...PLANTILLA, valores: { usuario, conexion: nombre } },
        adjunto: null,
      }),
    });
  }
}
