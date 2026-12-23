import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type BaseDeReparto = 'superficie_util_por_dias' | 'solo_sembrado' | 'manual';

/** Una recomendación del servidor que no impide repartir. */
export interface AvisoDeReparto {
  codigo:
    'base_fuera_de_niif' | 'fecha_movida_a_periodo_abierto' | 'reparto_manual' | 'divisiones_mayores_que_el_terreno';
  mensaje: string;
  fechaOriginal?: string;
}

/** Lo que recibe un ciclo. */
export interface LineaDeReparto {
  cicloId: string;
  cicloCodigo: string;
  baseCalculada: string;
  monto: string;
}

/** Un reparto tal como lo manda el servidor; el dinero va como texto. */
export interface Reparto {
  id: string;
  localidadId: string;
  mes: string;
  fecha: string;
  base: BaseDeReparto;
  deCierre: boolean;
  rubroId: string;
  rubroNombre: string;
  monto: string;
  superficieUtilM2: string | null;
  montoNoAbsorbido: string;
  estado: 'vigente' | 'anulado';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  lineas: LineaDeReparto[];
  avisos: AvisoDeReparto[];
}

/** Lo que se repartiría si se confirmara hoy. */
export interface PropuestaDeReparto {
  localidadId: string;
  mes: string;
  fecha: string;
  base: BaseDeReparto;
  deCierre: boolean;
  saldoDeLaBolsa: string;
  monto: string;
  superficieUtilM2: string | null;
  montoNoAbsorbido: string;
  lineas: LineaDeReparto[];
  avisos: AvisoDeReparto[];
}

/** Lo que se manda al repartir; con `lineas` el reparto es manual. */
export interface DatosDeReparto {
  localidadId: string;
  mes: string;
  rubroId: string;
  monto: string | null;
  deCierre: boolean;
  lineas: Array<{ cicloId: string; monto: string }> | null;
}

export interface FiltrosDeRepartos {
  localidadId?: string | null;
  desde?: string | null;
  hasta?: string | null;
}

const RUTA = '/cultivos/repartos';

/** Solo viaja lo que tiene valor. */
function consultaDe(filtros: FiltrosDeRepartos, base: Record<string, string> = {}): Record<string, string> {
  const consulta = { ...base };
  for (const [clave, valor] of Object.entries(filtros)) if (valor) consulta[clave] = valor;
  return consulta;
}

export class ApiRepartos {
  constructor(private readonly http: ClienteHttp) {}

  /** Con los anulados, para que el historial quede completo. */
  listar(filtros: FiltrosDeRepartos = {}) {
    return this.http.obtener<Reparto[]>(RUTA, consultaDe(filtros, { incluirAnulados: 'true' }));
  }

  proponer(localidadId: string, mes: string, deCierre: boolean) {
    return this.http.obtener<PropuestaDeReparto>(`${RUTA}/propuesta`, {
      localidadId,
      mes,
      deCierre: String(deCierre),
    });
  }

  repartir(datos: DatosDeReparto) {
    return this.http.crear<Reparto>(RUTA, datos);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<Reparto>(`${RUTA}/${id}/anular`, { motivo });
  }
}

export const apiRepartos = new ApiRepartos(clienteHttp);
