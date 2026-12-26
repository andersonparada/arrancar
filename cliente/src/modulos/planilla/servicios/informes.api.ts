import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { AvisoDePago } from './pagos.tipos';

export type AsuntoDeInforme = 'no_alcanza' | 'disputa' | 'pide_aclaracion' | 'otro';
export type MedioDeInforme = 'en_persona' | 'correo' | 'mensajeria' | 'otro';

export interface DatosDeInforme {
  planillaId: string | null;
  asunto: AsuntoDeInforme;
  fecha: string;
  medio: MedioDeInforme;
  acuse: string | null;
  notas: string | null;
}

export interface Informe extends DatosDeInforme {
  id: string;
  descuentoId: string;
  estado: 'vigente' | 'anulado';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  avisos: AvisoDePago[];
}

const DE_LA_ORDEN = '/planilla/descuentos';
const INFORMES = '/planilla/informes-al-juzgado';

/** Las constancias de lo que se informó al juzgado. */
export class ApiInformes {
  constructor(private readonly http: ClienteHttp) {}

  deLaOrden(descuentoId: string) {
    return this.http.obtener<Informe[]>(`${DE_LA_ORDEN}/${descuentoId}/informes`);
  }

  registrar(descuentoId: string, datos: DatosDeInforme) {
    return this.http.crear<Informe>(`${DE_LA_ORDEN}/${descuentoId}/informes`, datos);
  }

  anotarAcuse(informeId: string, acuse: string) {
    return this.http.reemplazar<Informe>(`${INFORMES}/${informeId}/acuse`, { acuse });
  }

  anular(informeId: string, motivo: string) {
    return this.http.crear<void>(`${INFORMES}/${informeId}/anular`, { motivo });
  }
}

export const apiInformes = new ApiInformes(clienteHttp);
