import { nombreDe, type TarjetaEnEdicion } from './edicion-del-dia';
import { loQueFaltaDeLasNuevas } from './faltantes-de-nuevas';
import { textoDeLasHoras } from './lo-que-falta';
import { quienesViajan, type Contexto } from './envio-del-dia';
import { comoNumero, malEscrito, MAXIMO_DE_HORAS, pasaDeUnDia } from './numeros-del-dia';
import { preguntaDeLaCausa, sinCausa, vaPorHora } from './reglas-del-dia';
import { tituloDeTarjeta } from './textos-del-dia';

const tituloEn = ({ formas }: Contexto, tarjeta: TarjetaEnEdicion) =>
  tituloDeTarjeta(formas.get(tarjeta.formaDeLaborId)!);

const esPorHora = ({ formas }: Contexto, tarjeta: TarjetaEnEdicion) =>
  formas.get(tarjeta.formaDeLaborId)?.forma === 'hora';

function loMalEscrito(contexto: Contexto): string | null {
  const { dia } = contexto;
  for (const tarjeta of dia.tarjetas) {
    const textos = [tarjeta.total, ...tarjeta.renglones.flatMap((r) => [r.cantidad, r.horas])];
    if (textos.some(malEscrito)) {
      return `Revise los números de ${tituloEn(contexto, tarjeta)}: se escriben como 12 o 12.50.`;
    }
  }
  const persona = dia.personas.find((p) => malEscrito(p.horasExtra));
  return persona ? `Revise las horas de más de ${nombreDe(persona)}.` : null;
}

function demasiadasHoras(contexto: Contexto): string | null {
  const { dia, formas } = contexto;
  const tope = `no pueden pasar de ${MAXIMO_DE_HORAS}`;
  for (const tarjeta of dia.tarjetas.filter((t) => esPorHora(contexto, t))) {
    const renglon = tarjeta.renglones.find((r) => pasaDeUnDia(r.horas));
    const quien = renglon && dia.personas.find((p) => p.ref === renglon.ref);
    if (quien) return `Las horas de ${nombreDe(quien)} en ${tituloEn(contexto, tarjeta)} ${tope}.`;
  }
  const persona = dia.personas.find((p) => !vaPorHora(dia, p.ref, formas) && pasaDeUnDia(p.horasExtra));
  return persona ? `Las horas de más de ${nombreDe(persona)} ${tope}.` : null;
}

/** Con varias siembras hay que decir cuál, o que fue trabajo general: no se adivina. */
function faltaElLugar(contexto: Contexto, hayDondeElegir: boolean): string | null {
  const tarjeta = contexto.dia.tarjetas.find((t) => t.faltaElLugar && t.renglones.length);
  if (!tarjeta) return null;
  const titulo = tituloEn(contexto, tarjeta);
  if (hayDondeElegir) return `Diga dónde se hizo ${titulo}: elija la siembra o «Trabajo general».`;
  // Con lugar, el suyo se cerró; sin él, nunca se dijo.
  const porque = tarjeta.lugar ? 'el lugar donde se hizo ya está cerrado' : 'falta decir dónde y no hay qué elegir';
  return `${titulo}: ${porque}. Toque «Dejar como trabajo general» o avise a la oficina.`;
}

/** Un total escrito en una labor sin gente no se pagaría a nadie. */
function totalSinGente(contexto: Contexto): string | null {
  const tarjeta = contexto.dia.tarjetas.find(
    (t) => !t.renglones.length && t.modo === 'total_del_grupo' && t.total.trim() !== '',
  );
  return tarjeta ? `Diga quiénes hicieron ${tituloEn(contexto, tarjeta)}, o quite la labor.` : null;
}

const enLasLabores = (contexto: Contexto, hayDondeElegir: boolean): string | null =>
  faltaElLugar(contexto, hayDondeElegir) ?? textoDeLasHoras(contexto.dia, contexto.formas) ?? totalSinGente(contexto);

/** «Vino unas horas» pide la cifra, menor que la jornada: la jornada entera es «Vino». */
function malasUnasHoras({ dia }: Contexto): string | null {
  const persona = dia.personas.find(
    (p) => p.unasHoras !== null && !((comoNumero(p.unasHoras) ?? Infinity) < p.horasDeJornada),
  );
  return persona
    ? `Escriba cuántas horas vino ${nombreDe(persona)}: menos de ${persona.horasDeJornada}. Si hizo la jornada, marque «Vino».`
    : null;
}

const deLasPersonas = (contexto: Contexto, fecha?: string): string | null =>
  loQueFaltaDeLasNuevas(contexto.dia, fecha) ?? malasUnasHoras(contexto);

/** Lo que hay que arreglar antes de guardar, dicho para corregirlo; nulo si se puede. */
export function queImpideGuardar(contexto: Contexto, fecha?: string, hayDondeElegir = true): string | null {
  const { dia, formas } = contexto;
  if (dia.nadieTrabajo) return null;
  if (!quienesViajan(dia).length) return 'Marque quién vino, o diga que nadie trabajó.';
  const sinDatos = deLasPersonas(contexto, fecha);
  if (sinDatos) return sinDatos;
  if (sinCausa(dia, formas).length) return `Diga ${preguntaDeLaCausa(dia).slice(1, -1).toLowerCase()}.`;
  return enLasLabores(contexto, hayDondeElegir) ?? loMalEscrito(contexto) ?? demasiadasHoras(contexto);
}
