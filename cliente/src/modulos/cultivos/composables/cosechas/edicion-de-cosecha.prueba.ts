import { describe, expect, it } from 'vitest';
import {
  cosechaNueva,
  datosDeCosecha,
  faltaParaGuardar,
  otraCalidad,
  otraIgual,
  renglonNuevo,
  type EdicionDeCosecha,
} from './edicion-de-cosecha';

function completa(): EdicionDeCosecha {
  const edicion = cosechaNueva('2026-12-15', { cicloId: 'c1', bodegaId: 'b1' });
  Object.assign(edicion.renglones[0]!, { articuloId: 'a1', cantidad: '25.5', mermaNormalPct: '2' });
  return edicion;
}

describe('datosDeCosecha', () => {
  it('manda la cantidad con punto decimal y sin volumen ni densidad fuera del método por volumen', () => {
    const datos = datosDeCosecha(completa());
    expect(datos.renglones[0]).toMatchObject({
      articuloId: 'a1',
      cantidad: '25.5',
      volumenM3: null,
      densidadTM3: null,
      mermaNormalPct: '2',
      calidad: null,
    });
  });

  it('por volumen no manda la cantidad: el servidor la calcula', () => {
    const edicion = completa();
    Object.assign(edicion.renglones[0]!, { metodoDeMedicion: 'volumen', volumenM3: '40', densidadTM3: '0.75' });
    expect(datosDeCosecha(edicion).renglones[0]).toMatchObject({
      cantidad: null,
      volumenM3: '40',
      densidadTM3: '0.75',
    });
  });

  it('deja fuera el renglón vacío', () => {
    const edicion = completa();
    edicion.renglones.push(renglonNuevo(2));
    expect(datosDeCosecha(edicion).renglones).toHaveLength(1);
  });
});

describe('faltaParaGuardar', () => {
  it('con todo escrito no falta nada', () => {
    expect(faltaParaGuardar(completa())).toBeNull();
  });

  it('dice qué falta, en orden: ciclo, bodega y productos', () => {
    expect(faltaParaGuardar(cosechaNueva('2026-12-15'))).toBe('Elija el ciclo.');
    expect(faltaParaGuardar(cosechaNueva('2026-12-15', { cicloId: 'c1' }))).toMatch(/bodega/);
    expect(faltaParaGuardar(cosechaNueva('2026-12-15', { cicloId: 'c1', bodegaId: 'b1' }))).toMatch(
      /al menos un producto/,
    );
  });

  it('pide la cantidad, o el volumen y la densidad por volumen', () => {
    const edicion = completa();
    edicion.renglones[0]!.cantidad = '';
    expect(faltaParaGuardar(edicion)).toMatch(/cantidad cosechada/);
    edicion.renglones[0]!.metodoDeMedicion = 'volumen';
    expect(faltaParaGuardar(edicion)).toMatch(/volumen en m³ y la densidad/);
  });

  it('revisa que la merma y la humedad vayan de 0 a 100', () => {
    const edicion = completa();
    edicion.renglones[0]!.humedadPct = '120';
    expect(faltaParaGuardar(edicion)).toMatch(/de 0 a 100/);
  });
});

describe('otraCalidad y otraIgual', () => {
  it('otra calidad conserva el producto y el método, y vacía lo medido', () => {
    const origen = completa().renglones[0]!;
    const nueva = otraCalidad({ ...origen, calidad: 'Primera' }, 5);
    expect(nueva).toMatchObject({ clave: 5, articuloId: 'a1', mermaNormalPct: '2', calidad: '', cantidad: '' });
  });

  it('otra igual conserva ciclo, fecha y bodega', () => {
    const nueva = otraIgual(completa());
    expect(nueva).toMatchObject({ cicloId: 'c1', fecha: '2026-12-15', bodegaId: 'b1' });
    expect(nueva.renglones).toHaveLength(1);
    expect(nueva.renglones[0]!.articuloId).toBeNull();
  });
});
