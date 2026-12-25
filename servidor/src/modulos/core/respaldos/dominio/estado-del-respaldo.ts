/** Las dos copias que se vigilan: la del propio servidor y la que sale de él. */
export type Copia = 'local' | 'externa';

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
}

export type EstadoDelRespaldo = Record<Copia, SituacionDeCopia>;

export interface ProblemaDeRespaldo {
  copia: Copia;
  problema: Problema;
  motivo: string | null;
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
function problemaDe({ configurada, ultima, fallo }: SituacionDeCopia, ahora: Date): Problema | null {
  if (!configurada) return 'sin_configurar';
  if (fallo) return 'fallo';
  if (!ultima) return 'nunca';
  const horas = (ahora.getTime() - ultima.getTime()) / 3_600_000;
  if (horas < -MINUTOS_DE_ADELANTO / 60) return 'fecha_futura';
  return horas > HORAS_DE_TOLERANCIA ? 'atrasado' : null;
}

/** Lo que hay que avisar; sin problemas, los respaldos están al día. */
export function problemasDelRespaldo(estado: EstadoDelRespaldo, ahora: Date): ProblemaDeRespaldo[] {
  return (['local', 'externa'] as const).flatMap((copia) => {
    const situacion = estado[copia];
    const problema = problemaDe(situacion, ahora);
    const motivo = problema === 'fallo' ? (situacion.fallo?.motivo ?? null) : null;
    return problema ? [{ copia, problema, motivo }] : [];
  });
}
