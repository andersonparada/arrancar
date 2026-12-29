import { dependenciasCompartidas } from '../modulos/core/compartido/infraestructura/dependencias-compartidas.js';
import type { SolicitudResuelta } from '../modulos/core/contratos/facturacion-fel-ordenes.contratos.js';
import type { DependenciasDelMotor } from '../modulos/facturacion-fel/aplicacion/motor/dependencias.js';
import { ProcesarSolicitud } from '../modulos/facturacion-fel/aplicacion/motor/procesar-solicitud.js';
import type {
  AccesoFel,
  CapacidadesDelCertificador,
  EnvioFel,
} from '../modulos/facturacion-fel/aplicacion/puertos/certificador-fel.js';
import { dependenciasDelMotor } from '../modulos/facturacion-fel/composicion/motor.js';
import { CertificadorSimulado } from '../modulos/facturacion-fel/infraestructura/certificadores/simulador/certificador-simulado.js';
import { ColaDeSolicitudesPostgres } from '../modulos/facturacion-fel/infraestructura/persistencia/cola-de-solicitudes.postgres.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';

/** El simulador, contando lo que se le pide y dejando meter algo antes o después de certificar. */
export class CertificadorEspia extends CertificadorSimulado {
  emisiones: string[] = [];
  consultas: string[] = [];
  antes: (() => Promise<void>) | null = null;
  despues: (() => Promise<void>) | null = null;

  override async emitir(envio: EnvioFel, acceso: AccesoFel) {
    const antes = this.antes;
    this.antes = null;
    await antes?.();
    this.emisiones.push(envio.referencia);
    const resultado = await super.emitir(envio, acceso);
    const despues = this.despues;
    this.despues = null;
    await despues?.();
    return resultado;
  }

  override consultar(referencia: string, acceso: AccesoFel) {
    this.consultas.push(referencia);
    return super.consultar(referencia, acceso);
  }

  sinDevolverElOriginal(): void {
    const capacidades: CapacidadesDelCertificador = { ...this.capacidades, alRepetirReferencia: 'desconocido' };
    Object.assign(this, { capacidades: { ...capacidades, consultaPorReferencia: false } });
  }
}

export class MotorDePrueba {
  readonly certificador = new CertificadorEspia();
  readonly recibidas: SolicitudResuelta[] = [];
  /** Lo que iría al registro del servidor. */
  readonly fallos: unknown[] = [];
  private readonly cola = new ColaDeSolicitudesPostgres();

  dependencias(cambios: Partial<DependenciasDelMotor> = {}): DependenciasDelMotor {
    return {
      ...dependenciasDelMotor(dependenciasCompartidas(), (error) => this.fallos.push(error)),
      certificadores: { de: () => this.certificador },
      dueno: {
        avisar: async (_operador, resuelta) => {
          this.recibidas.push(resuelta);
          resuelta.acusarRecibo();
        },
      },
      ...cambios,
    };
  }

  tomar(pausados: string[] = []) {
    return this.cola.tomar({ limite: 10, segundos: 60, porEmpresa: 10, pausados });
  }

  /** Lo que hace el trabajador en una pasada. */
  async vuelta(cambios: Partial<DependenciasDelMotor> = {}): Promise<void> {
    const procesar = new ProcesarSolicitud(this.dependencias(cambios));
    await this.cola.vencer();
    for (const tomada of await this.tomar()) await procesar.ejecutar(tomada);
  }
}

/** Como si hubiera pasado una hora: vencen los turnos y las esperas. */
export async function pasaUnaHora(): Promise<void> {
  await comoPropietario(
    `update facturacion_fel.solicitudes
        set proximo_intento_en = proximo_intento_en - interval '2 hours', enviada_en = enviada_en - interval '1 hour',
            tomada_hasta = tomada_hasta - interval '1 hour'`,
    [],
  );
}

export async function vaciarSolicitudes(): Promise<void> {
  for (const tabla of ['intentos', 'respuestas', 'contenidos_de_solicitud']) {
    await comoPropietario(`delete from facturacion_fel.${tabla}`, []);
  }
  await comoPropietario('delete from facturacion_fel.solicitudes where solicitud_anulada_id is not null', []);
  await comoPropietario('delete from facturacion_fel.solicitudes', []);
}

export interface FilaDeSolicitud {
  estado: string;
  motivo_de_revision: string | null;
  campos_con_diferencias: string[] | null;
  intentos: number;
  codigo_de_rechazo: string | null;
  autorizacion: string | null;
  xml_archivo_id: string | null;
  anulado_en: Date | null;
  entregada_al_dueno_en: Date | null;
  error_de_entrega: string | null;
}

export const filaDe = async (id: string) =>
  (
    await comoPropietario<FilaDeSolicitud & Record<string, unknown>>(
      'select * from facturacion_fel.solicitudes where id = $1',
      [id],
    )
  )[0]!;
