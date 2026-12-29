import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { SolicitudResuelta } from '../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { Solicitud } from '../../dominio/solicitud/solicitud.js';
import type { Tomada } from '../puertos/repositorio-del-envio.js';
import { cambiarConMiToma, type DependenciasDelMotor } from './dependencias.js';
import { TomaPerdida } from './errores.js';
import { proximoIntento } from './plazos.js';

function avisoDe(solicitud: Solicitud, acusarRecibo: () => void): SolicitudResuelta {
  return {
    solicitudId: solicitud.id,
    recurso: solicitud.recursoDueno!,
    documentoId: solicitud.documentoDuenoId!,
    operacion: solicitud.operacion,
    resultado: solicitud.estado as 'certificada' | 'rechazada',
    autorizacion: solicitud.autorizacion,
    serie: solicitud.serie,
    numero: solicitud.numero,
    certificadoEn: solicitud.certificadoEn,
    nitDelCertificador: solicitud.nitDelCertificador,
    nombreDelCertificador: solicitud.nombreDelCertificador,
    xmlArchivoId: solicitud.xmlArchivoId,
    captura: solicitud.captura,
    codigoDeRechazo: solicitud.codigoDeRechazo,
    motivoDeRechazo: solicitud.motivoDeRechazo,
    acusarRecibo,
  };
}

/** El dueño registra en su transacción y ahí mismo queda entregada: las dos cosas o ninguna. */
export class Entregador {
  constructor(private readonly dependencias: DependenciasDelMotor) {}

  async entregar(operador: Operador, tomada: Tomada): Promise<void> {
    try {
      await this.avisarAlDueno(operador, tomada);
    } catch (error) {
      if (error instanceof TomaPerdida) throw error;
      // La factura no se pierde: queda certificada y se vuelve a avisar.
      await this.dejarParaDespues(operador, tomada, error);
    }
  }

  private avisarAlDueno(operador: Operador, tomada: Tomada): Promise<void> {
    const { unidadDeTrabajo, envio, dueno } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const solicitud = (await envio.buscar(tomada.id))!;
      let recibida = false;
      await dueno.avisar(
        operador,
        avisoDe(solicitud, () => (recibida = true)),
      );
      if (!recibida) throw new Error('Ningún módulo activo registró la factura.');
      await cambiarConMiToma(envio, tomada, { entregadaAlDuenoEn: new Date(), errorDeEntrega: null, soltar: true });
    });
  }

  private async dejarParaDespues(operador: Operador, tomada: Tomada, error: unknown): Promise<void> {
    const { unidadDeTrabajo, envio, politica } = this.dependencias;
    const minutos = await politica.minutosEntreIntentos(operador);
    const errorDeEntrega = (error instanceof Error ? error.message : 'Falló al registrarla.').slice(0, 500);
    await unidadDeTrabajo.ejecutar(operador, () =>
      cambiarConMiToma(envio, tomada, {
        errorDeEntrega,
        proximoIntentoEn: proximoIntento(new Date(), { minutos, intentos: minutos.length }),
        soltar: true,
      }),
    );
  }
}
