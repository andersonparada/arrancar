import type * as api from '../../servicios/dias-de-cuadrilla.tipos';
import { personaAEnviar } from '../trabajadores/edicion-de-alta-rapida';
import { type DiaEnEdicion, type PersonaDelDiaEnEdicion, type TarjetaEnEdicion } from './edicion-del-dia';
import { lugarAEnviar } from './lugar-del-dia';
import { horasAEnviar, numeroAEnviar } from './numeros-del-dia';
import { porNombre, tarjetasOrdenadas } from './orden-del-dia';
import { causaDe, estaIncompleto, vaPorHora, type Formas } from './reglas-del-dia';

export interface Contexto {
  dia: DiaEnEdicion;
  formas: Formas;
}

/** Los que viajan: quienes tienen situación (un prestado sin marcar no), por nombre. */
export function quienesViajan(dia: DiaEnEdicion): PersonaDelDiaEnEdicion[] {
  if (dia.nadieTrabajo) return [];
  const orden = porNombre(dia);
  return dia.personas.filter((p) => p.situacion !== null).sort((a, b) => orden.get(a.ref)! - orden.get(b.ref)!);
}

function datosDe({ dia, formas }: Contexto, persona: PersonaDelDiaEnEdicion) {
  const presente = persona.situacion === 'presente';
  const unasHoras = presente ? persona.unasHoras : null;
  const conExtra = presente && unasHoras === null && !vaPorHora(dia, persona.ref, formas);
  return {
    ref: persona.ref,
    situacion: persona.situacion!,
    medioDia: presente && persona.medioDia,
    causaDelDiaIncompleto: estaIncompleto(dia, persona, formas) ? causaDe(dia, persona) : null,
    horas: unasHoras === null ? null : horasAEnviar(unasHoras),
    horasExtra: conExtra ? horasAEnviar(persona.horasExtra) : null,
  };
}

function personaDelEnvio(contexto: Contexto, persona: PersonaDelDiaEnEdicion): api.PersonaDelEnvio {
  const datos = datosDe(contexto, persona);
  if (!persona.nueva) return { ...datos, trabajadorId: persona.trabajadorId! };
  const { primerDia, motivoDelPrimerDia } = persona;
  return {
    ...datos,
    personaNueva: personaAEnviar(persona.nueva),
    ...(primerDia ? { primerDia, motivoDelPrimerDia: motivoDelPrimerDia.trim() || null } : {}),
  };
}

function tarjetaDelEnvio({ formas }: Contexto, tarjeta: TarjetaEnEdicion, orden: number): api.TarjetaDelEnvio {
  const forma = formas.get(tarjeta.formaDeLaborId)!;
  const esDestajo = forma.forma === 'destajo';
  const delGrupo = esDestajo && tarjeta.modo === 'total_del_grupo';
  return {
    formaDeLaborId: tarjeta.formaDeLaborId,
    orden,
    dondeTexto: tarjeta.dondeTexto.trim() || null,
    ...lugarAEnviar(tarjeta),
    modoDeCantidad: esDestajo ? tarjeta.modo : null,
    totalDelGrupo: delGrupo ? numeroAEnviar(tarjeta.total) : null,
    cadaUnoEnLoSuyo: false,
    renglones: tarjeta.renglones.map((r) => ({
      persona: r.ref,
      parte: r.parte === null ? null : String(r.parte),
      horas: forma.forma === 'hora' ? horasAEnviar(r.horas) : null,
      cantidad: esDestajo && !delGrupo ? numeroAEnviar(r.cantidad) : null,
    })),
  };
}

/**
 * Lo que se manda al guardar: una labor sin nadie no viaja. El borrador pasa todas las labores, para no perder lo
 * escrito en ellas. Con «nadie trabajó» se conservan en la pantalla (por si fue un toque equivocado) y no viajan.
 */
export function contenidoDelDia(contexto: Contexto, labores?: TarjetaEnEdicion[]): api.ContenidoDelDia {
  const { dia } = contexto;
  return {
    nadieTrabajo: dia.nadieTrabajo,
    ...(dia.horasCortas && !dia.nadieTrabajo ? { horasDelDiaCorto: dia.horasCortas } : {}),
    personas: quienesViajan(dia).map((p) => personaDelEnvio(contexto, p)),
    tarjetas: tarjetasOrdenadas(dia, labores).map((t, i) => tarjetaDelEnvio(contexto, t, i + 1)),
  };
}
