import { describe, expect, it } from 'vitest';
import { createPinia } from 'pinia';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import TablaDeLaHoja from '../../componentes/dia/TablaDeLaHoja.vue';
import { conAsuetos, diasDeLaSemana, PAPEL_DE_LA_HOJA } from './hoja-semanal';

describe('la hoja semanal', () => {
  it('va de lunes a domingo, también si se pide un domingo o cruza el mes', () => {
    const semana = diasDeLaSemana('2026-03-01');

    expect([semana[0], semana.at(-1)]).toEqual([
      { fecha: '2026-02-23', titulo: 'lun 23' },
      { fecha: '2026-03-01', titulo: 'dom 1' },
    ]);
  });

  it('se imprime acostada y deja anotar quién hizo cada labor y cuánto', async () => {
    const datos = {
      cuadrilla: { nombre: 'Corte', localidadNombre: 'La Vega' },
      dias: diasDeLaSemana('2026-03-02'),
      personas: [],
    };

    const html = await renderToString(
      createSSRApp({ render: () => h(TablaDeLaHoja, datos as never) }).use(createPinia()),
    );

    expect(PAPEL_DE_LA_HOJA).toContain('landscape');
    expect(html).toContain('el número de la labor y cuánto hizo');
    expect(html).toContain('V 2-45 / 3-1');
    expect(html).toContain('Labores de la semana');
    expect(html).toMatch(/>10<\/th>/);
    // La clave y las labores salen en la primera hoja: van antes de la lista de la gente.
    expect(html.indexOf('Labores de la semana')).toBeLessThan(html.indexOf('>Persona</th>'));
    expect(html).toContain('descanso, o eventual que no se llamó');
  });
});

describe('la hoja señala los asuetos y repite la semana', () => {
  const dias = conAsuetos(diasDeLaSemana('2026-12-21'), [
    { fecha: '2026-12-24', nombre: 'Nochebuena', medioDia: true },
    { fecha: '2026-12-25', nombre: 'Navidad', medioDia: false },
  ]);

  it('distingue el día entero del medio día', () => {
    expect(dias.map(({ marca }) => marca).filter(Boolean)).toEqual([
      'Asueto desde el mediodía: Nochebuena',
      'Asueto: Navidad',
    ]);
  });

  it('la cuadrilla, el lugar y la semana van en el encabezado de la tabla, que se repite en cada página', async () => {
    const datos = { cuadrilla: { nombre: 'Corte', localidadNombre: 'La Vega' }, dias, personas: [] };

    const html = await renderToString(
      createSSRApp({ render: () => h(TablaDeLaHoja, datos as never) }).use(createPinia()),
    );
    const encabezado = html.slice(html.lastIndexOf('<thead'), html.lastIndexOf('</thead>'));

    expect(encabezado).toContain('La Vega');
    expect(encabezado).toContain('print:table-row');
    expect(encabezado).toContain('Asueto: Navidad');
  });
});
