import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { HembraPendiente, Parto, TipoDeParto } from './reproduccion.api';

export type SinDestetados = 'murieron' | 'vendidos_o_pasados';

export interface DatosDeCamada {
  madreId: string;
  fecha: string;
  tipo: TipoDeParto;
  criasVivas: number;
  criasMuertas: number;
  criasMomificadas: number;
  pesoTotalKg: string | null;
  loteId: string | null;
  servicioId: string | null;
  claveDeCaptura: string | null;
}

export interface CamadaRegistrada {
  parto: Parto;
  categoriaPropuestaDeLaMadre: string | null;
  avisos: { codigo: string; mensaje: string }[];
  repetido: boolean;
}

export interface DatosDeDesteteDeCamada {
  partoId: string;
  fecha: string;
  cabezas: number;
  pesoTotalKg: string | null;
  sinDestetados: SinDestetados | null;
  loteDeOrigenId: string | null;
  loteDeDestinoId: string | null;
  claveDeCaptura: string;
}

export interface DesteteDeCamada {
  id: string;
  madreId: string;
  partoId: string;
  fecha: string;
  cabezas: number;
  pesoTotalKg: string | null;
  sinDestetados: SinDestetados | null;
  loteDeOrigenId: string | null;
  loteDeDestinoId: string | null;
  estado: 'vigente' | 'anulado';
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
}

export interface DesteteDeCamadaRegistrado {
  destete: DesteteDeCamada;
  nacidosVivos: number;
  repetido: boolean;
}

/** Las cifras de la ficha de una cerda; cada dato es nulo si no se sabe (nunca 0 por falta de dato). */
export interface CifrasDeLaCerda {
  nacidosVivos: number;
  destetados: number | null;
  /** Los nacidos vivos de las camadas que suman `destetados`: solo contra estos se comparan. */
  nacidosVivosDeLasDestetadas: number | null;
  diasDeDesteteAServicio: number | null;
  camadas: {
    partoId: string;
    fecha: string;
    nacidosVivos: number;
    destetados: number | null;
    gananciaDiariaKg: number | null;
  }[];
}

/** Una camada a la que ya toca destetar. */
export interface CamadaPorDestetar extends HembraPendiente {
  partoId: string;
  nacidosVivos: number;
  loteId: string;
}

const CAMADAS = '/ganaderia/camadas';
const DESTETES = `${CAMADAS}/destetes`;

export class ApiCamadas {
  constructor(private readonly http: ClienteHttp) {}

  registrarParto(datos: DatosDeCamada) {
    return this.http.crear<CamadaRegistrada>(CAMADAS, datos);
  }

  destetar(datos: DatosDeDesteteDeCamada) {
    return this.http.crear<DesteteDeCamadaRegistrado>(DESTETES, datos);
  }

  anularDestete(id: string, motivo: string) {
    return this.http.crear<DesteteDeCamada>(`${DESTETES}/${id}/anulacion`, { motivo });
  }
}

export const apiCamadas = new ApiCamadas(clienteHttp);
