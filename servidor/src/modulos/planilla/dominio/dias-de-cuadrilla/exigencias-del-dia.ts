import { DiaNoSePuedeGuardar, diaInvalido } from './errores-de-dia.js';
import { DIA_ENTERO, MEDIO } from './partes-del-dia.js';
import { conJornal, conSueldo, type PersonaPartida, type RenglonDeLaPersona } from './persona-del-dia.js';

const nombreDe = ({ deLaForma }: RenglonDeLaPersona) =>
  deLaForma.unidad ? `${deLaForma.labor} por ${deLaForma.unidad}` : deLaForma.labor;

function exigirCantidad({ persona }: PersonaPartida, renglon: RenglonDeLaPersona): void {
  if (renglon.forma !== 'destajo' || renglon.cantidad !== null) return;
  const unidad = renglon.deLaForma.unidad ?? 'unidades';
  throw new DiaNoSePuedeGuardar(
    'sin_cantidad',
    `Falta la cantidad (${unidad}) de ${persona.nombre} en ${renglon.deLaForma.labor}.`,
  );
}

function exigirPrecioOJornal({ persona }: PersonaPartida, renglon: RenglonDeLaPersona): void {
  if (renglon.deLaForma.usaJornalDeLaPersona) {
    if (conJornal(persona) || conSueldo(persona)) return;
    throw new DiaNoSePuedeGuardar(
      'sin_jornal',
      `${persona.nombre} no tiene jornal para ${nombreDe(renglon)}. Avise a la oficina o póngale otra labor.`,
    );
  }
  if (renglon.precio === null) {
    throw new DiaNoSePuedeGuardar('sin_precio', `Falta el precio de ${nombreDe(renglon)}. Avise a la oficina.`);
  }
}

/** Lo que aún no se puede pagar: en este paso se completa antes de guardar (los pendientes son de PL-DIA-5b). */
function exigirConQuePagar(partida: PersonaPartida, renglon: RenglonDeLaPersona): void {
  exigirCantidad(partida, renglon);
  const cubreElSueldo = conSueldo(partida.persona) && !renglon.deLaForma.seSumaAlDia && renglon.forma !== 'hora';
  if (!cubreElSueldo) exigirPrecioOJornal(partida, renglon);
}

/** Más de la jornada total máxima, extra en labor peligrosa o extra con tareas: las revisa la oficina (PL-DIA-5b). */
function exigirHorasSinRevision({ persona, partes }: PersonaPartida, maxima: number): void {
  const extra = (persona.horasExtra ?? 0) + partes.extras.reduce((a, b) => a + b, 0);
  if (extra === 0) return;
  const peligrosa = persona.renglones.some((r, i) => r.deLaForma.peligrosa && (persona.horasExtra || partes.extras[i]));
  const conTarea = persona.renglones.some((r, i) => r.forma === 'destajo' && partes.partes[i]! > 0);
  const ordinarias = persona.horasExtra ? persona.jornada : partes.ordinarias.reduce((a, b) => a + b, 0);
  if (peligrosa || conTarea || ordinarias + extra + persona.horasExtraYaAnotadas > maxima) {
    throw new DiaNoSePuedeGuardar(
      'horas_por_revisar',
      `Las horas extra de ${persona.nombre} las tiene que revisar la oficina antes de anotarlas.`,
    );
  }
}

/** El pago por día va en medios días: cada precio suma ½ o 1. */
function exigirMediosDias({ persona, partes }: PersonaPartida): void {
  if (conSueldo(persona)) return;
  const porPrecio = new Map<string, number>();
  persona.renglones.forEach((r, i) => {
    if (r.forma !== 'dia') return;
    const llave = r.precio?.precio ?? 'jornal';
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

/** Quien cobra solo por tarea no puede quedar con parte del día sin labor. */
function exigirLabor({ persona, partes }: PersonaPartida): void {
  const cubierto = partes.partes.reduce((a, b) => a + b, 0);
  if (cubierto < partes.trabajada && !conJornal(persona) && !conSueldo(persona)) {
    throw new DiaNoSePuedeGuardar(
      'sin_labor',
      `${persona.nombre} cobra por tarea y le falta labor. Póngale su labor o avise a la oficina.`,
    );
  }
}

/** Todo lo que impide guardar a una persona presente. @throws DiaNoSePuedeGuardar */
export function exigirQueSePuedaPagar(partida: PersonaPartida, jornadaTotalMaxima: number): void {
  exigirExtraDeUnaSolaForma(partida);
  for (const renglon of partida.persona.renglones) exigirConQuePagar(partida, renglon);
  exigirHorasSinRevision(partida, jornadaTotalMaxima);
  exigirMediosDias(partida);
  exigirLabor(partida);
}
