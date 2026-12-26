import type { PersonaSinIgss } from '../../servicios/revision.api';

/** Un grupo de personas sin IGSS: la frase que las presenta, ellas y lo que hay que hacer. */
export interface GrupoSinIgss {
  inicio: string;
  personas: PersonaSinIgss[];
  fin: string;
}

export interface AvisoSinIgss {
  texto: string;
  grupos: GrupoSinIgss[];
}

function textoGeneral(cuantas: number, enTramite: boolean): string {
  const una = cuantas === 1;
  const van = una ? '1 persona va sin IGSS.' : `${cuantas} personas van sin IGSS.`;
  const empresa = enTramite ? 'La inscripción de la empresa está en trámite' : 'La empresa está inscrita';
  const reportar = una ? 'debe reportarla' : 'debe reportarlas a todas';
  const pasa = una ? 'Si se accidenta' : 'Si se accidentan';
  return `${van} ${empresa} y ${reportar}. ${pasa} o el IGSS revisa, la empresa puede tener que pagar las cuotas atrasadas y los gastos.`;
}

function conDpi(personas: PersonaSinIgss[]): GrupoSinIgss {
  const una = personas.length === 1;
  const inicio = una ? 'Tiene DPI y sigue sin afiliar:' : 'Tienen DPI y siguen sin afiliar:';
  return { inicio, personas, fin: 'Cambie su afiliación y vuelva a calcular.' };
}

const sinDpi = (personas: PersonaSinIgss[]): GrupoSinIgss => ({
  inicio: personas.length === 1 ? 'Le falta el DPI:' : 'Les falta el DPI:',
  personas,
  fin: '',
});

/** El aviso de quienes van sin afiliar, separados por si ya tienen DPI; `null` si no hay nadie. */
export function avisoSinIgss(personas: PersonaSinIgss[]): AvisoSinIgss | null {
  if (personas.length === 0) return null;
  const listas = [
    { personas: personas.filter((p) => p.conDpi), armar: conDpi },
    { personas: personas.filter((p) => !p.conDpi), armar: sinDpi },
  ];
  return {
    texto: textoGeneral(
      personas.length,
      personas.some((p) => p.enTramite),
    ),
    grupos: listas.filter((l) => l.personas.length > 0).map((l) => l.armar(l.personas)),
  };
}

/** Lo que va después de cada nombre de una lista de `total`: «a, b y c.». */
export function despuesDelNombre(posicion: number, total: number): string {
  if (posicion === total - 1) return '.';
  return posicion === total - 2 ? ' y ' : ', ';
}
