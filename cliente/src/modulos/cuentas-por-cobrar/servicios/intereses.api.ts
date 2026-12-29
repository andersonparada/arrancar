import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  CondonacionDeInteres,
  DocumentacionDeInteres,
  EstadoDeIntereses,
  InteresesCorridos,
  InteresesDelCliente,
  PactoDeInteres,
  PactoSolicitado,
} from './tipos-de-intereses';

export type * from './tipos-de-intereses';

const RUTA = '/cuentas-por-cobrar/intereses';

/** El interés por mora: encendido, pactos, cálculo estimado, cobro con documento y condonación. */
export class ApiIntereses {
  constructor(private readonly http: ClienteHttp) {}

  estado() {
    return this.http.obtener<EstadoDeIntereses>(RUTA);
  }

  encender(motivo: string, versionDelAviso: string) {
    return this.http.crear<EstadoDeIntereses>(`${RUTA}/encender`, { motivo, versionDelAviso });
  }

  apagar(motivo: string) {
    return this.http.crear<EstadoDeIntereses>(`${RUTA}/apagar`, { motivo });
  }

  pactos(clienteId?: string) {
    return this.http.obtener<PactoDeInteres[]>(`${RUTA}/pactos`, clienteId ? { clienteId } : {});
  }

  registrarPacto(pacto: PactoSolicitado) {
    return this.http.crear<{ id: string }>(`${RUTA}/pactos`, pacto);
  }

  terminarPacto(id: string, motivo: string) {
    return this.http.crear<void>(`${RUTA}/pactos/${id}/terminar`, { motivo });
  }

  subirPacto(archivo: File) {
    return this.http.subir<{ archivoId: string }>(`${RUTA}/pactos/archivos`, archivo);
  }

  archivoDelPacto(id: string) {
    return this.http.descargar(`${RUTA}/pactos/${id}/archivo`);
  }

  exportarCorridos(hasta?: string) {
    return this.http.descargar(`${RUTA}/corridos/exportar`, hasta ? { hasta } : {});
  }

  delCliente(clienteId: string, hasta?: string) {
    return this.http.obtener<InteresesDelCliente>(`${RUTA}/clientes/${clienteId}`, hasta ? { hasta } : {});
  }

  corridos(hasta?: string) {
    return this.http.obtener<InteresesCorridos>(`${RUTA}/corridos`, hasta ? { hasta } : {});
  }

  documentar(datos: DocumentacionDeInteres) {
    return this.http.crear<void>(`${RUTA}/documentar`, datos);
  }

  condonar(datos: CondonacionDeInteres) {
    return this.http.crear<void>(`${RUTA}/condonar`, datos);
  }

  reservaDelRecibo(cobroId: string) {
    return this.http.obtener<{ monto: string | null; texto: string | null }>(`${RUTA}/recibos/${cobroId}`);
  }
}

export const apiIntereses = new ApiIntereses(clienteHttp);
