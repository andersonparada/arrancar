/** Las copias que se vigilan: la del propio servidor, la de la carpeta externa y la subida a la nube. */
export type Copia = 'local' | 'externa' | 'nube';

export type Problema = 'nunca' | 'atrasado' | 'fallo' | 'sin_configurar' | 'fecha_futura';

export interface FalloDeRespaldo {
  en: Date;
  /** Código de la etapa que falló (`infra/respaldo/respaldo.sh`); nunca el mensaje del sistema. */
  motivo: string;
}

export interface SituacionDeCopia {
  configurada: boolean;
  ultima: Date | null;
  fallo: FalloDeRespaldo | null;
  /** Cuánto puede tener la última buena antes de avisar; sin él, 26 horas. */
  horasDeTolerancia?: number;
}

/** Sin `nube`, esta instalación no sube a ninguna y no se la nombra. */
export type EstadoDelRespaldo = Record<'local' | 'externa', SituacionDeCopia> & { nube?: SituacionDeCopia };

export interface ProblemaDeRespaldo {
  copia: Copia;
  problema: Problema;
  motivo: string | null;
  /** Solo en `atrasado`: el plazo que se pasó. */
  horas?: number;
}

/** El respaldo es diario: pasadas 26 horas sin uno bueno, algo anda mal (el mismo margen del servicio). */
const HORAS_DE_TOLERANCIA = 26;
/** El reloj del respaldo y el de la aplicación pueden diferir un poco; más que esto es una fecha que no vale. */
const MINUTOS_DE_ADELANTO = 5;

export const ESTADO_SIN_RESPALDOS: EstadoDelRespaldo = {
  local: { configurada: true, ultima: null, fallo: null },
  externa: { configurada: true, ultima: null, fallo: null },
};

/** Lo peor primero: sin configurar, un intento fallido, nunca hecho y, al final, viejo. */
function problemaDe(situacion: SituacionDeCopia, ahora: Date): Problema | null {
  const { configurada, ultima, fallo, horasDeTolerancia = HORAS_DE_TOLERANCIA } = situacion;
  if (!configurada) return 'sin_configurar';
  if (fallo) return 'fallo';
  if (!ultima) return 'nunca';
  const horas = (ahora.getTime() - ultima.getTime()) / 3_600_000;
  if (horas < -MINUTOS_DE_ADELANTO / 60) return 'fecha_futura';
  return horas > horasDeTolerancia ? 'atrasado' : null;
}

/** La carpeta y la nube son dos formas de sacar la copia del servidor: basta una, pero se vigila cada una puesta. */
export function copiasQueSeVigilan({ externa, nube }: EstadoDelRespaldo): Copia[] {
  if (!nube) return ['local', 'externa'];
  return externa.configurada ? ['local', 'externa', 'nube'] : ['local', 'nube'];
}

function problemasDeLaCopia(copia: Copia, situacion: SituacionDeCopia, ahora: Date): ProblemaDeRespaldo[] {
  const problema = problemaDe(situacion, ahora);
  if (!problema) return [];
  const motivo = problema === 'fallo' ? (situacion.fallo?.motivo ?? null) : null;
  const horas = situacion.horasDeTolerancia ?? HORAS_DE_TOLERANCIA;
  return [{ copia, problema, motivo, ...(problema === 'atrasado' && { horas }) }];
}

/** Lo que hay que avisar; sin problemas, los respaldos están al día. */
export function problemasDelRespaldo(estado: EstadoDelRespaldo, ahora: Date): ProblemaDeRespaldo[] {
  return copiasQueSeVigilan(estado).flatMap((copia) => problemasDeLaCopia(copia, estado[copia]!, ahora));
}
