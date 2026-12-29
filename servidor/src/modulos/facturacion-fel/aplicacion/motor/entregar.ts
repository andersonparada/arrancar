import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { ErrorEsperado } from '../../../core/compartido/dominio/errores.js';
import type { SolicitudResuelta } from '../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import type { Solicitud } from '../../dominio/solicitud/solicitud.js';
import type { Tomada } from '../puertos/repositorio-del-envio.js';
import { contextoParaEntregar } from './contexto-del-trabajador.js';
import { cambiarConMiToma, type DependenciasDelMotor } from './dependencias.js';
import { NadieRegistroLaFactura, TomaPerdida } from './errores.js';
import { leerDteCertificado } from './leer-dte-certificado.js';
import { proximoIntento } from './plazos.js';

function avisoDe(solicitud: Solicitud, extra: Pick<SolicitudResuelta, 'dte' | 'acusarRecibo'>): SolicitudResuelta {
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
    motivoDelMesDeclarado: solicitud.mesDeclaradoMotivo,
    ...extra,
  };
}

/** Lo que ve la bandeja: el mensaje de un fallo inesperado puede traer SQL, clientes y montos (M1, M7). */
function loQueSePuedeDecir(error: unknown, { operacion, estado }: Solicitud): string {
  if (error instanceof ErrorEsperado) return error.message.slice(0, 500);
  if (estado === 'rechazada') return 'El rechazo todavía no se pudo registrar; se volverá a intentar solo.';
  const que = operacion === 'anular' ? 'La anulación' : 'La factura';
  return `${que} ya está certificada, pero falta registrarla; se volverá a intentar sola.`;
}

/** El dueño registra en su transacción y ahí mismo queda entregada: las dos cosas o ninguna. */
export class Entregador {
  constructor(private readonly dependencias: DependenciasDelMotor) {}

  async entregar(operador: Operador, tomada: Tomada): Promise<void> {
    try {
      await this.avisarAlDueno(await this.contextoDelDueno(operador, tomada), tomada);
    } catch (error) {
      if (error instanceof TomaPerdida) throw error;
      // La factura no se pierde: queda certificada y se vuelve a avisar.
      await this.dejarParaDespues(operador, tomada, error);
    }
  }

  private async contextoDelDueno(operador: Operador, { id }: Tomada): Promise<Operador> {
    const { unidadDeTrabajo, envio } = this.dependencias;
    const solicitud = await unidadDeTrabajo.ejecutar(operador, () => envio.buscar(id));
    return contextoParaEntregar(operador, solicitud?.recursoDueno ?? null);
  }

  private avisarAlDueno(operador: Operador, tomada: Tomada): Promise<void> {
    const { unidadDeTrabajo, envio, dueno } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const solicitud = (await envio.buscar(tomada.id))!;
      let recibida = false;
      const dte = await leerDteCertificado(this.dependencias, solicitud);
      await dueno.avisar(operador, avisoDe(solicitud, { dte, acusarRecibo: () => (recibida = true) }));
      if (!recibida) throw new NadieRegistroLaFactura();
      const entregada = { entregadaAlDuenoEn: new Date(), errorDeEntrega: null, codigoDeErrorDeEntrega: null };
      await cambiarConMiToma(envio, tomada, { ...entregada, soltar: true });
    });
  }

  private async dejarParaDespues(operador: Operador, tomada: Tomada, error: unknown): Promise<void> {
    const { unidadDeTrabajo, envio, politica, alFallar } = this.dependencias;
    if (!(error instanceof ErrorEsperado)) alFallar(error);
    const minutos = await politica.minutosEntreIntentos(operador);
    await unidadDeTrabajo.ejecutar(operador, async () =>
      cambiarConMiToma(envio, tomada, {
        errorDeEntrega: loQueSePuedeDecir(error, (await envio.buscar(tomada.id))!),
        codigoDeErrorDeEntrega: error instanceof ErrorEsperado ? error.codigo : null,
        proximoIntentoEn: proximoIntento(new Date(), { minutos, intentos: minutos.length }),
        soltar: true,
      }),
    );
  }
}
