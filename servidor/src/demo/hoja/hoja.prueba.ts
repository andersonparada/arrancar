import { describe, expect, it } from 'vitest';
import { calendarioDeLaDemo } from '../calendario.js';
import { planDelComercio } from '../comercio/plan.js';
import { planDeLaFinca } from '../finca/plan.js';
import { aManoDeLaCarniceria } from './carniceria.js';
import { minutosDeLaCarniceria } from './carniceria-minutos.js';
import { aManoDeLaQueseria } from './queseria.js';
import { minutosDeLaQueseria } from './queseria-minutos.js';
import * as ejemplo from './cifras-de-ejemplo.soporte.js';
import { aManoDelComercio } from './comercio-a-mano.js';
import { minutosDelComercio } from './comercio-minutos.js';
import { aManoDeLaFinca } from './finca-a-mano.js';
import { minutosDeLaFinca } from './finca-minutos.js';
import { NOMBRES_EN_PANTALLA } from './nombres-en-pantalla.js';
import { aManoDeLaOficina } from './oficina-a-mano.js';
import { minutosDeLaOficina } from './oficina-minutos.js';
import { PANTALLAS } from './pantallas.js';
import { hojaEnTexto, type SeccionDeLaHoja } from './seccion.js';

const conocidos = new Set<string>([...Object.values(PANTALLAS).flat(), ...Object.values(NOMBRES_EN_PANTALLA).flat()]);

function hojaDe(dia: string): string {
  const calendario = { ...calendarioDeLaDemo(dia, dia), conQueseria: true, conCarniceria: true } as const;
  const [finca, comercio] = [planDeLaFinca(calendario), planDelComercio(calendario)];
  const { nomina } = ejemplo.CIFRAS_DE_EJEMPLO_DE_LA_FINCA;
  const secciones: SeccionDeLaHoja[] = [
    {
      ...{ titulo: 'Finca', usuarios: [], aMano: aManoDeLaFinca(nomina) },
      minutos: minutosDeLaFinca(ejemplo.CIFRAS_DE_EJEMPLO_DE_LA_FINCA, finca),
    },
    {
      ...{
        titulo: 'Comercio',
        usuarios: [],
        aMano: aManoDelComercio(ejemplo.CIFRAS_DE_EJEMPLO_DEL_COMERCIO, comercio),
      },
      minutos: minutosDelComercio(ejemplo.CIFRAS_DE_EJEMPLO_DEL_COMERCIO, comercio),
    },
    {
      ...{ titulo: 'Oficina', usuarios: [], aMano: aManoDeLaOficina(ejemplo.CIFRAS_DE_EJEMPLO_DE_LA_OFICINA) },
      minutos: minutosDeLaOficina(ejemplo.CIFRAS_DE_EJEMPLO_DE_LA_OFICINA),
    },
    {
      ...{ titulo: 'Quesería', usuarios: [], aMano: aManoDeLaQueseria(calendario) },
      minutos: minutosDeLaQueseria(['Hay leche.'], 'queseriaduena'),
    },
    {
      ...{ titulo: 'Carnicería', usuarios: [], aMano: aManoDeLaCarniceria(calendario) },
      minutos: minutosDeLaCarniceria({ hay: () => 10, cifras: ['Hay canal.'] }),
    },
  ];
  return hojaEnTexto(calendario, secciones);
}

describe('la hoja entera', () => {
  // La prueba del cliente revisa que esos nombres sigan escritos en las pantallas.
  it.each(['2027-01-04', '2026-12-24'])(
    'el %s solo pone entre «» nombres que están en la lista de las pantallas',
    (dia) => {
      const citados = [...hojaDe(dia).matchAll(/«([^«»]+)»/g)].map(([, nombre]) => nombre!);
      expect(citados.length).toBeGreaterThan(100);
      expect([...new Set(citados.filter((nombre) => !conocidos.has(nombre)))]).toEqual([]);
    },
  );
});
