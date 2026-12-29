/** Un escalón del historial fiscal de la empresa; sin `vigenteDesde` rige desde el inicio. */
export interface EscalonFiscal {
  vigenteDesde: string | null;
  tipoDePersona: 'individual' | 'juridica';
  regimenIva: string;
  regimenIsr: string | null;
}

export interface FotoFiscalDelEjercicio {
  /** Los tres, al 31 de diciembre; nulos sin datos fiscales. */
  tipoDePersona: 'individual' | 'juridica' | null;
  regimenIva: string | null;
  regimenIsr: string | null;
  /** Algún mes del año estuvo en el régimen sobre utilidades. */
  huboUtilidades: boolean;
}

const vigenteEl = (escalones: readonly EscalonFiscal[], primerDiaDelMes: string): EscalonFiscal | undefined =>
  escalones
    .filter(({ vigenteDesde }) => vigenteDesde === null || vigenteDesde <= primerDiaDelMes)
    .sort((a, b) => (b.vigenteDesde ?? '').localeCompare(a.vigenteDesde ?? ''))[0];

export function fotoFiscalDelEjercicio(escalones: readonly EscalonFiscal[], ejercicio: number): FotoFiscalDelEjercicio {
  const meses = Array.from({ length: 12 }, (_, i) =>
    vigenteEl(escalones, `${ejercicio}-${String(i + 1).padStart(2, '0')}-01`),
  );
  const alCierre = meses[11];
  return {
    tipoDePersona: alCierre?.tipoDePersona ?? null,
    regimenIva: alCierre?.regimenIva ?? null,
    regimenIsr: alCierre?.regimenIsr ?? null,
    huboUtilidades: meses.some((escalon) => escalon?.regimenIsr === 'utilidades'),
  };
}
