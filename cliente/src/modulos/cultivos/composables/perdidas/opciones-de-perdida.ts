import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import type { CausaDePerdida, SoporteDePerdida } from '../../servicios/perdidas.api';

/** Cómo se llama cada causa de pérdida en pantalla. */
export const CAUSAS_DE_PERDIDA: Record<CausaDePerdida, string> = {
  sequia: 'Sequía',
  exceso_de_lluvia: 'Exceso de lluvia',
  granizo: 'Granizo',
  helada: 'Helada',
  plaga: 'Plaga',
  enfermedad: 'Enfermedad',
  incendio: 'Incendio',
  robo: 'Robo',
  otra: 'Otra (explíquela)',
};

/** Cómo se llama cada soporte de la pérdida en pantalla. */
export const SOPORTES_DE_PERDIDA: Record<SoporteDePerdida, string> = {
  ninguno: 'Todavía no tengo ninguno',
  acta_notarial: 'Acta notarial',
  acta_de_la_sat: 'Acta de la SAT',
  denuncia: 'Denuncia',
  informe_tecnico: 'Informe técnico',
};

const porNombre = (opciones: { valor: string | null; texto: string }[]) =>
  [...opciones].sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

/** Las causas por nombre, con «Otra» al final porque pide explicación. */
export function opcionesDeCausa() {
  const todas = opcionesDeLista<CausaDePerdida>(CAUSAS_DE_PERDIDA, false);
  return [
    { valor: null, texto: 'Elija la causa' },
    ...porNombre(todas.filter(({ valor }) => valor !== 'otra')),
    ...todas.filter(({ valor }) => valor === 'otra'),
  ];
}

/** Los soportes: primero «ninguno» (lo que más pasa en el campo) y luego los demás por nombre. */
export function opcionesDeSoporte() {
  const todos = opcionesDeLista<SoporteDePerdida>(SOPORTES_DE_PERDIDA, false);
  return [
    ...todos.filter(({ valor }) => valor === 'ninguno'),
    ...porNombre(todos.filter(({ valor }) => valor !== 'ninguno')),
  ];
}
