import { describe, expect, it } from 'vitest';
import type { AsuetoLaboral } from '../dominio/cifras.js';
import { CifrasEnMemoria } from './casos-uso/cifras-en-memoria.soporte.js';
import { CalendarioLaboralDePlanilla } from './calendario-laboral-de-planilla.js';

function calendarioCon(filas: Omit<AsuetoLaboral, 'id' | 'version'>[]) {
  const repositorio = new CifrasEnMemoria<AsuetoLaboral>((a, b) => a.fecha === b.fecha);
  const listo = Promise.all(filas.map((fila) => repositorio.agregar(fila)));
  return listo.then(() => new CalendarioLaboralDePlanilla(repositorio));
}

describe('CalendarioLaboralDePlanilla', () => {
  it('sin disposiciones de ley, es el calendario del core', async () => {
    const calendario = await calendarioCon([]);

    expect((await calendario.asuetoDe('2026-04-03'))?.nombre).toBe('Viernes Santo');
    expect(await calendario.asuetoDe('2026-08-15')).toBeNull();
    expect((await calendario.asuetoDe('2026-12-24'))?.medioDia).toBe(true);
    expect(await calendario.asuetoDe('2026-03-10')).toBeNull();
  });

  it('suma lo que una ley agrega y resta lo que quita', async () => {
    const calendario = await calendarioCon([
      {
        fecha: '2027-03-08',
        efecto: 'agrega',
        nombre: 'Día de la Mujer',
        medioDia: false,
        aplicaA: 'todos',
        fuente: 'Decreto',
      },
      {
        fecha: '2027-10-20',
        efecto: 'quita',
        nombre: 'Día de la Revolución',
        medioDia: false,
        aplicaA: 'todos',
        fuente: 'Decreto',
      },
    ]);

    expect((await calendario.asuetoDe('2027-03-08'))?.origen).toBe('asueto_laboral');
    expect(await calendario.asuetoDe('2027-10-20')).toBeNull();
    expect((await calendario.asuetoDe('2026-10-20'))?.nombre).toBe('Día de la Revolución');
  });

  it('una fecha inválida es un error del dato', async () => {
    const calendario = await calendarioCon([]);

    await expect(calendario.asuetoDe('2026-02-30')).rejects.toThrow();
  });
});
