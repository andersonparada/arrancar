/**
 * QA-17: un asueto que se declara después de aprobar la ordinaria. Semana del 7 al 13 de diciembre de 2026: asueto el 8,
 * trabajado con recargo, y el 10 declarado tarde, cuando ya se pagó como día común. La ordinaria más su complementaria
 * dan lo mismo que calcular todo junto con el asueto desde el principio.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGO, conceptoDe, montoDe, novedadDe, reciboDe } from './entrada-de-ejemplo.soporte.js';
import type { NovedadDeCalculo } from './entrada.js';
import {
  asueto,
  DESTAJO,
  enDiciembre,
  enRecargo,
  entradaDeQuincena,
  JORNAL,
  type Persona,
  type Quincena,
} from './promedio-del-asueto.soporte.js';

const SEMANA = { desde: enDiciembre(7), hasta: enDiciembre(13) };
const ANTERIOR = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'];
const COMO_MONTO = conceptoDe('jornal', {
  id: 'recargo_como_monto',
  claveDeSistema: null,
  naturaleza: 'salario_extraordinario',
  formaDeCalculo: 'monto_fijo',
});

function recibo(quincena: Quincena, complementaria = false) {
  const entrada = entradaDeQuincena({ ...quincena, periodo: SEMANA });
  return reciboDe({ ...entrada, complementaria, conceptos: [...CATALOGO, COMO_MONTO] });
}

type Recibo = ReturnType<typeof recibo>;

const ingresos = ({ lineas }: Recibo): number =>
  lineas.filter(({ tipo }) => tipo === 'ingreso').reduce((suma, { monto }) => suma + monto, 0);

const comunes = (persona: Persona, dias: number[]) => dias.map((dia) => persona.dia(enDiciembre(dia)));

const de = (persona: Persona, novedades: NovedadDeCalculo[], asuetos = [asueto(8), asueto(10)]): Quincena => ({
  persona,
  novedades,
  novedadesPrevias: ANTERIOR.map((fecha) => persona.dia(fecha)),
  asuetos,
});

/** La ordinaria sin el asueto del 10 y la complementaria, con o sin el recargo anotado como monto. */
function porPartes(persona: Persona, monto: string | null) {
  const tomadas = [...comunes(persona, [7, 9, 10, 11, 12]), persona.recargo(enDiciembre(8))];
  const ordinaria = recibo(de(persona, tomadas, [asueto(8)]));
  const septimo = ordinaria.lineas.find(({ semanaDesde, fechaDelAsueto }) => semanaDesde && !fechaDelAsueto)!;
  const delOcho = ordinaria.lineas.find(({ fechaDelAsueto }) => fechaDelAsueto === enDiciembre(8))!;
  const pendiente = novedadDe({
    fecha: enDiciembre(10),
    clase: 'monto',
    conceptoId: COMO_MONTO.id,
    cantidad: null,
    monto,
  });
  const complementaria = recibo(
    {
      ...de(persona, monto ? [pendiente] : []),
      yaPagado: {
        novedades: tomadas,
        septimo: new Map([[SEMANA.desde, { monto: septimo.monto, laborados: septimo.cantidad! }]]),
        asuetoPorFecha: new Map([[enDiciembre(8), delOcho.monto]]),
      },
    },
    true,
  );
  return { ordinaria, complementaria };
}

const CASOS = [
  {
    quien: 'Ana, a jornal, sin anotar el recargo',
    persona: JORNAL,
    monto: null,
    diez: JORNAL.dia(enDiciembre(10)),
    antes: 16_000,
    septimo: 18_133,
  },
  {
    quien: 'Ana, con el recargo de Q64.00',
    persona: JORNAL,
    monto: '64.00',
    diez: enRecargo(enDiciembre(10)),
    antes: 16_000,
    septimo: 19_200,
  },
  {
    quien: 'Dino, a destajo, sin anotar el recargo',
    persona: DESTAJO,
    monto: null,
    diez: DESTAJO.dia(enDiciembre(10)),
    antes: 26_000,
    septimo: 29_250,
  },
  {
    quien: 'Dino, con el recargo de Q97.50',
    persona: DESTAJO,
    monto: '97.50',
    diez: enRecargo(enDiciembre(10), '8.00', '24.3750'),
    antes: 26_000,
    septimo: 30_875,
  },
];

describe('el séptimo de un asueto creado tarde (QA-17)', () => {
  it.each(CASOS)('$quien: la ordinaria y la complementaria suman lo de calcular todo junto', (caso) => {
    const { persona, monto, diez, antes, septimo } = caso;
    const junto = recibo(de(persona, [...comunes(persona, [7, 9, 11, 12]), persona.recargo(enDiciembre(8)), diez]));
    const { ordinaria, complementaria } = porPartes(persona, monto);

    expect(montoDe(junto, 'SEPTIMO')).toBe(septimo);
    expect(montoDe(ordinaria, 'SEPTIMO')).toBe(antes);
    expect(montoDe(complementaria, 'SEPTIMO')).toBe(septimo - antes);
    expect(ingresos(ordinaria) + ingresos(complementaria)).toBe(ingresos(junto));
  });
});
