import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import {
  CorreoAAccesoTotal,
  type DependenciasDeCorreoAAccesoTotal,
} from '../../core/identidad/aplicacion/correo-a-acceso-total.js';
import type { AvisoDeAnulacionDelPasado } from '../aplicacion/puertos/puertos-de-tramites-fel.js';

const PLANTILLA = {
  asunto: 'Anulación de una venta de un día anterior',
  mensaje:
    'El usuario {usuario} pidió anular {venta}, del {fecha}, por Q{total}.\n\nMotivo: {motivo}\n\n' +
    'Si no la reconoce, revise el reporte «Facturas certificadas y anuladas».',
  marcadoresDelAsunto: [],
  marcadoresDelMensaje: ['usuario', 'venta', 'fecha', 'total', 'motivo'],
};

type Dependencias = DependenciasDeCorreoAAccesoTotal & { nombreDeLaEmpresa: () => Promise<string> };

const diaMesAnio = (fecha: string) => fecha.split('-').reverse().join('/');

/** Correo a quienes tienen acceso total, menos a quien la pidió. */
export class AvisoDeAnulacionPorCorreo implements AvisoDeAnulacionDelPasado {
  private readonly correo: CorreoAAccesoTotal;

  constructor(private readonly dependencias: Dependencias) {
    this.correo = new CorreoAAccesoTotal(dependencias);
  }

  avisar(operador: Operador, venta: Parameters<AvisoDeAnulacionDelPasado['avisar']>[1], motivo: string): Promise<void> {
    const nombre = venta.numeroImpreso ? `la venta ${venta.numeroImpreso}` : 'una venta';
    const valores = { venta: nombre, fecha: diaMesAnio(venta.fecha), total: venta.total, motivo };
    return this.correo.enviar(operador, {
      excepto: operador.usuarioId,
      redactar: async (usuario) => ({
        tipo: 'cuentas-por-cobrar.aviso_de_anulacion',
        origen: { recurso: 'cuentas-por-cobrar.ventas', registroId: venta.id },
        empresa: await this.dependencias.nombreDeLaEmpresa(),
        responderA: null,
        plantilla: { ...PLANTILLA, valores: { usuario, ...valores } },
        adjunto: null,
      }),
    });
  }
}
