import { nombreDe, type TarjetaEnEdicion } from './edicion-del-dia';
import { loQueFaltaDeLasNuevas } from './faltantes-de-nuevas';
import { quienesViajan, type Contexto } from './envio-del-dia';
import { malEscrito, MAXIMO_DE_HORAS, numeroAEnviar, pasaDeUnDia } from './numeros-del-dia';
import { sinCausa, vaPorHora } from './reglas-del-dia';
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

function faltaLaHora(contexto: Contexto): string | null {
  const tarjeta = contexto.dia.tarjetas.find(
    (t) => esPorHora(contexto, t) && t.renglones.some((r) => !numeroAEnviar(r.horas)),
  );
  return tarjeta ? `Escriba cuántas horas en ${tituloEn(contexto, tarjeta)}.` : null;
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
function faltaElLugar(contexto: Contexto): string | null {
  const tarjeta = contexto.dia.tarjetas.find((t) => t.faltaElLugar && t.renglones.length);
  return tarjeta ? `Diga dónde se hizo ${tituloEn(contexto, tarjeta)}: elija la siembra o «Trabajo general».` : null;
}

/** Un total escrito en una labor sin gente no se pagaría a nadie. */
function totalSinGente(contexto: Contexto): string | null {
  const tarjeta = contexto.dia.tarjetas.find(
    (t) => !t.renglones.length && t.modo === 'total_del_grupo' && t.total.trim() !== '',
  );
  return tarjeta ? `Diga quiénes hicieron ${tituloEn(contexto, tarjeta)}, o quite la labor.` : null;
}

const enLasLabores = (contexto: Contexto): string | null =>
  faltaElLugar(contexto) ?? faltaLaHora(contexto) ?? totalSinGente(contexto);

/** Lo que hay que arreglar antes de guardar, dicho para corregirlo; nulo si se puede. */
export function queImpideGuardar(contexto: Contexto, fecha?: string): string | null {
  const { dia, formas } = contexto;
  if (dia.nadieTrabajo) return null;
  if (!quienesViajan(dia).length) return 'Marque quién vino, o diga que nadie trabajó.';
  const sinDatos = loQueFaltaDeLasNuevas(dia, fecha);
  if (sinDatos) return sinDatos;
  if (sinCausa(dia, formas).length) return 'Diga por qué fue medio día.';
  return enLasLabores(contexto) ?? loMalEscrito(contexto) ?? demasiadasHoras(contexto);
}
