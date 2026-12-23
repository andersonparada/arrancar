import type { FormaDePagoDeLabor } from './datos-de-labor.js';
import { enDiezmilesimas, type PrecioVigente } from './reglas-de-precio.js';
import { enQuetzales, fechaLegible, type RelatoDePrecios } from './relato-de-precios.js';

export interface AvisoDeLabor {
  codigo: string;
  mensaje: string;
}

/** Lo de la forma que decide cómo se compara su precio con el mínimo del día. */
export interface FormaQueSeCompara {
  forma: FormaDePagoDeLabor;
  unidad: string | null;
  seSumaAlDia: boolean;
}

export interface PrecioContraElMinimo extends FormaQueSeCompara {
  precio: string;
  /** El mínimo diario de la ley, con dos decimales. */
  minimoDiario: string;
}

const HORAS_DEL_DIA = 8n;

const deDiezmilesimas = (valor: bigint) => `${valor / 10_000n}.${String(valor % 10_000n).padStart(4, '0')}`;

/** Un precio por hora contra el mínimo del día. */
export interface EquivalenciaPorHora {
  horas: number;
  /** Lo que da ese precio en las horas del día. */
  enElDia: string;
  /** El precio por hora que alcanza el mínimo, hacia arriba al centavo. */
  haceFalta: string;
}

export function equivalenciaPorHora(precio: string, minimoDiario: string): EquivalenciaPorHora {
  const porCentavo = HORAS_DEL_DIA * 100n;
  const centavos = (enDiezmilesimas(minimoDiario) + porCentavo - 1n) / porCentavo;
  return {
    horas: Number(HORAS_DEL_DIA),
    enElDia: deDiezmilesimas(enDiezmilesimas(precio) * HORAS_DEL_DIA),
    haceFalta: deDiezmilesimas(centavos * 100n),
  };
}

/** ¿El precio por día o por hora queda bajo el mínimo del día? A destajo depende de cuánto se haga. */
export function noAlcanzaElMinimo({ forma, precio, minimoDiario }: PrecioContraElMinimo): boolean {
  if (forma === 'destajo') return false;
  const porDia = enDiezmilesimas(precio) * (forma === 'hora' ? HORAS_DEL_DIA : 1n);
  return porDia < enDiezmilesimas(minimoDiario);
}

/** Cuántas unidades hacen el mínimo de un día, hacia arriba. */
export function unidadesParaElMinimo(precio: string, minimoDiario: string): bigint {
  const valor = enDiezmilesimas(precio);
  return (enDiezmilesimas(minimoDiario) + valor - 1n) / valor;
}

const enPalabras = (unidad: string, cuantas: bigint) => {
  if (unidad.includes(' ')) return `unidades («${unidad}»)`;
  if (cuantas === 1n) return unidad;
  return /[aeiouáéíóú]$/i.test(unidad) ? `${unidad}s` : `${unidad}es`;
};

/** Lo que conviene saber de un precio frente al mínimo; nunca impide guardarlo (§5.3). */
export function avisoDelMinimo(datos: PrecioContraElMinimo): AvisoDeLabor | null {
  if (datos.forma === 'destajo') {
    if (datos.seSumaAlDia || datos.unidad === null) return null;
    const cuantas = unidadesParaElMinimo(datos.precio, datos.minimoDiario);
    return {
      codigo: 'unidades_para_el_minimo',
      mensaje: `Con este precio hacen falta ${cuantas} ${enPalabras(datos.unidad, cuantas)} para llegar al mínimo del día (${enQuetzales(datos.minimoDiario)} ÷ ${enQuetzales(datos.precio)}).`,
    };
  }
  if (!noAlcanzaElMinimo(datos)) return null;
  return { codigo: 'precio_bajo_el_minimo', mensaje: mensajeBajoElMinimo(datos) };
}

function mensajeBajoElMinimo({ forma, precio, minimoDiario }: PrecioContraElMinimo): string {
  const minimo = enQuetzales(minimoDiario);
  if (forma !== 'hora') return `El precio queda bajo el salario mínimo del día (${minimo}).`;
  const { horas, enElDia, haceFalta } = equivalenciaPorHora(precio, minimoDiario);
  const cuenta = `${enQuetzales(precio)} por hora son ${enQuetzales(enElDia)} en ${horas} horas`;
  return `${cuenta}; el mínimo del día es ${minimo}: hacen falta ${enQuetzales(haceFalta)} por hora.`;
}

export const AVISO_DE_REBAJA_SIN_ACUERDO: AvisoDeLabor = {
  codigo: 'rebaja_sin_acuerdo_firmado',
  mensaje: 'Anotó una rebaja sin fecha de acuerdo firmado: conviene tener la constancia con las personas.',
};

/** El precio de finca queda por debajo de un general que ya está cargado para después. */
function avisoDelGeneralQueNoAplica(relato: RelatoDePrecios, propio: PrecioVigente, general: PrecioVigente) {
  const suyo = relato.monto(propio);
  const delGeneral = relato.monto(general);
  const queda = suyo === null ? 'con su precio propio' : `en ${suyo}`;
  const elGeneral = `el precio general ${delGeneral === null ? '' : `de ${delGeneral} `}desde el ${fechaLegible(general.vigenteDesde)}`;
  return {
    codigo: 'general_que_no_le_aplica',
    mensaje: `${relato.sujeto(propio.localidadId)} queda ${queda}: ${elGeneral} no le aplicará. Si ya se lo ofreció a esa gente o hace el mismo trabajo que las demás fincas, revíselo.`,
  };
}

/** La finca que sigue con su precio propio, menor que el general que se pone. */
function avisoDeFincaQueNoCambia(relato: RelatoDePrecios, propio: PrecioVigente): AvisoDeLabor {
  const monto = relato.monto(propio);
  const suPrecio = `uno propio ${monto === null ? '' : `de ${monto} `}desde el ${fechaLegible(propio.vigenteDesde)}`;
  return {
    codigo: 'finca_con_precio_propio',
    mensaje: `Este precio general no cambia el de ${relato.quien(propio.localidadId)}, que tiene ${suPrecio}.`,
  };
}

export interface AlcanceDelPrecio {
  nuevo: PrecioVigente;
  generalesQueNoLeAplican: readonly PrecioVigente[];
  fincasQueNoCambian: readonly PrecioVigente[];
}

/** A quién no le llega un precio: la finca no recibe el general que viene, o el general no cambia el de una finca. */
export function avisosDeAlcance(relato: RelatoDePrecios, alcance: AlcanceDelPrecio): AvisoDeLabor[] {
  const { nuevo, generalesQueNoLeAplican, fincasQueNoCambian } = alcance;
  return [
    ...generalesQueNoLeAplican.map((general) => avisoDelGeneralQueNoAplica(relato, nuevo, general)),
    ...fincasQueNoCambian.map((propio) => avisoDeFincaQueNoCambia(relato, propio)),
  ];
}
