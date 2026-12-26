import { DiaNoSePuedeGuardar, diaInvalido } from './errores-de-dia.js';
import { DIA_ENTERO, MEDIO } from './partes-del-dia.js';
import { conSueldo, jornadaDelDia, type PersonaPartida } from './persona-del-dia.js';

/** El pago por día va en medios días: cada precio suma ½ o 1. Con «Vino unas horas» se paga la proporción de ellas. */
function exigirMediosDias({ persona, partes }: PersonaPartida): void {
  if (conSueldo(persona) || persona.horas !== null) return;
  const porPrecio = new Map<string, number>();
  persona.renglones.forEach((r, i) => {
    if (r.forma !== 'dia') return;
    const llave = r.deLaForma.usaJornalDeLaPersona ? 'jornal' : (r.precio?.precio ?? r.deLaForma.id);
    porPrecio.set(llave, (porPrecio.get(llave) ?? 0) + partes.partes[i]!);
  });
  if ([...porPrecio.values()].some((parte) => parte !== MEDIO && parte !== DIA_ENTERO)) {
    throw new DiaNoSePuedeGuardar(
      'pago_por_dia_no_es_medio',
      `El pago por día va en medio día o día entero. Revise a ${persona.nombre}.`,
    );
  }
}

function exigirExtraDeUnaSolaForma({ persona }: PersonaPartida): void {
  if (persona.horasExtra !== null && persona.renglones.some(({ forma }) => forma === 'hora')) {
    throw diaInvalido(
      `En una labor por hora se escribe el total: quite las horas extra aparte de ${persona.nombre} y súmelas ahí.`,
    );
  }
}

/** «Vino unas horas» es menos que la jornada: la jornada entera es «Vino» y lo de más, horas extra. */
function exigirUnasHoras({ persona }: PersonaPartida): void {
  const jornada = jornadaDelDia(persona);
  if (persona.horas !== null && persona.horas >= jornada) {
    throw diaInvalido(
      `${persona.nombre} trabaja ${jornada / 100} horas ${persona.horasCortas ? 'ese día' : 'al día'}: si las hizo todas marque «Vino», y anote lo de más como horas extra.`,
    );
  }
}

/** Lo que está mal escrito y sí impide guardar; lo que solo falta queda pendiente. @throws DiaNoSePuedeGuardar */
export function exigirBienEscrito(partida: PersonaPartida): void {
  exigirUnasHoras(partida);
  exigirExtraDeUnaSolaForma(partida);
  exigirMediosDias(partida);
}
