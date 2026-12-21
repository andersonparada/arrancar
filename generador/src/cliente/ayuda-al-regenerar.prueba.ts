import { describe, expect, it } from 'vitest';
import { texto } from '../definicion/campos.js';
import { definirRecurso, type EntradaDeRecurso } from '../definicion/definir-recurso.js';
import { GenerarRecurso } from '../comandos/generar-recurso.js';
import { EscritorDeArchivos } from '../motor/escritor-de-archivos.js';
import { SistemaDeArchivosEnMemoria } from '../motor/sistema-de-archivos.js';
import { CLIENTE, MODULO_GENERADO, generarEnMemoria } from '../pruebas/modulo-de-prueba.js';
import { literal } from './literal.js';

const vaca: EntradaDeRecurso = {
  modulo: 'ganado',
  entidad: 'Vaca',
  plural: 'Vacas',
  genero: 'femenino',
  alcance: 'empresa',
  pantalla: 'completa',
  seccion: 'administracion',
  icono: 'Beef',
  campos: { nombre: texto({ requerido: true }) },
};

const AYUDA_ESCRITA = `import type { VacioDeLista } from '@/modulos/core/ayuda/vacio-de-lista';
export const AYUDA_GANADO = {
  vacas: {
    para: 'Texto ya validado.',
    pasos: ['Uno.', 'Dos.', 'Tres.'],
  },
  // generador: ayuda
} satisfies Record<string, AyudaDePantalla>;

export const VACIOS_GANADO = {
  vacas: {
    titulo: 'Título ya validado',
    descripcion: 'Descripción ya validada.',
    accion: 'Crear la primera',
  },
  // generador: vacios
} satisfies Record<string, VacioDeLista>;
`;

async function generarSobre(inicial: Record<string, string>, entrada = vaca) {
  const disco = new SistemaDeArchivosEnMemoria({ ...MODULO_GENERADO, ...inicial });
  const escritor = new EscritorDeArchivos(disco, '/p');
  await new GenerarRecurso(escritor, async () => definirRecurso(entrada)).ejecutar('ganado/vaca');
  escritor.confirmar();
  return { ayuda: disco.leer(`${CLIENTE}/ayuda.ts`), resumen: escritor.resumen };
}

const cuenta = (texto: string, parte: string) => texto.split(parte).length - 1;

describe('ayuda.ts al volver a generar', () => {
  it('respeta una llave ya escrita con otro texto y agrega solo las que faltan', async () => {
    const { ayuda, resumen } = await generarSobre({ [`${CLIENTE}/ayuda.ts`]: AYUDA_ESCRITA });

    expect(cuenta(ayuda, 'export const AYUDA_GANADO')).toBe(1);
    expect(cuenta(ayuda, '  vacas: {')).toBe(2);
    expect(ayuda).toContain("para: 'Texto ya validado.'");
    expect(ayuda).toContain("titulo: 'Título ya validado'");
    expect(ayuda).not.toContain(
      "Completar: qué hace la pantalla, quién la usa y qué debe tener lista antes; de 3 a 6 pasos; revisar el género.\n    para: 'Las",
    );
    expect(ayuda).toContain('fichaDeVaca: {');
    expect(ayuda).toContain('formularioDeVaca: {');
    expect(resumen.some(({ accion }) => accion === 'ya-estaba')).toBe(true);
  });

  it('generar dos veces seguidas no duplica ninguna llave', async () => {
    const primera = await generarSobre({});
    const segunda = await generarSobre({ [`${CLIENTE}/ayuda.ts`]: primera.ayuda });

    expect(segunda.ayuda).toBe(primera.ayuda);
    expect(cuenta(segunda.ayuda, 'formularioDeVaca: {')).toBe(1);
  });

  it('el formulario en página recibe su ayuda y el borrador trae tres pasos', async () => {
    const disco = await generarEnMemoria(vaca, 'ganado/vaca');

    expect(disco.leer(`${CLIENTE}/paginas/FormularioDeVaca.vue`)).toContain(':ayuda="AYUDA_GANADO.formularioDeVaca"');
    expect(disco.leer(`${CLIENTE}/ayuda.ts`)).toContain('de 3 a 6 pasos');
  });
});

describe('literal', () => {
  it('escapa apóstrofos, barras y saltos de línea', () => {
    expect(literal("L'Équipe \\ a\nb")).toBe("'L\\'Équipe \\\\ a\\nb'");
  });

  it('un nombre con apóstrofo no rompe los textos ni la ayuda generados', async () => {
    const disco = await generarEnMemoria(
      { ...vaca, textos: { singular: "vaca d'oro", plural: "vacas d'oro" } },
      'ganado/vaca',
    );

    expect(disco.leer(`${CLIENTE}/textos.ts`)).toContain("d\\'oro");
    expect(disco.leer(`${CLIENTE}/ayuda.ts`)).not.toMatch(/[^\\]d'oro/);
  });
});
