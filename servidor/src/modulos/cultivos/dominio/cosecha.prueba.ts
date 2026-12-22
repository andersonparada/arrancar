import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Cosecha, type IdentidadDeCosecha } from './cosecha.js';
import type { DatosDeCosecha, RenglonDeCosechaDatos } from './datos-de-cosecha.js';
import { CosechaInvalida, CosechaYaAnulada } from './errores-de-cosechas.js';

const identidad = (): IdentidadDeCosecha => ({
  id: Identificador.nuevo(),
  empresaId: Identificador.nuevo(),
  anio: 2026,
  numero: 1,
});

const renglon = (cambios: Partial<RenglonDeCosechaDatos> = {}): RenglonDeCosechaDatos => ({
  articuloId: crypto.randomUUID(),
  papel: 'principal',
  precioDeReferencia: null,
  costosDeVentaEstimados: null,
  cuentaEnProduccion: true,
  loteId: null,
  cantidad: '10.0000',
  calidad: null,
  costoUnitarioProvisional: '5.000000',
  costoCentavos: 5000,
  movimientoId: crypto.randomUUID(),
  metodoDeMedicion: 'bascula',
  volumenM3: null,
  densidadTM3: null,
  mermaNormalPct: null,
  cantidadBruta: null,
  humedadPct: null,
  boletaDeBascula: null,
  ...cambios,
});

const datos = (cambios: Partial<DatosDeCosecha> = {}): DatosDeCosecha => ({
  cicloId: crypto.randomUUID(),
  parcelaId: null,
  localidadId: crypto.randomUUID(),
  fecha: '2026-06-01',
  bodegaId: crypto.randomUUID(),
  documentoDeInventarioId: crypto.randomUUID(),
  valuacion: 'costo',
  cuentaDeOtrosIngresosId: null,
  recibidaTrasCierre: false,
  avisoDeCarencia: false,
  observaciones: null,
  renglones: [renglon()],
  ...cambios,
});

describe('Cosecha', () => {
  it('suma el costo de sus renglones y nace vigente', () => {
    const cosecha = Cosecha.registrar(
      identidad(),
      datos({ renglones: [renglon(), renglon({ papel: 'coproducto', costoCentavos: 2500 })] }),
    );

    expect(cosecha.costoTotalCentavos).toBe(7500);
    expect(cosecha.instantanea().estado).toBe('vigente');
  });

  it('pide al menos un producto', () => {
    expect(() => Cosecha.registrar(identidad(), datos({ renglones: [] }))).toThrow(CosechaInvalida);
  });

  it('un subproducto o un coproducto pueden cosecharse solos: lo que decide es el papel, no que cuente en la producción', () => {
    const soloSubproducto = datos({ renglones: [renglon({ papel: 'subproducto', cuentaEnProduccion: false })] });

    expect(Cosecha.registrar(identidad(), soloSubproducto).instantanea().estado).toBe('vigente');
  });

  it('una cosecha con todas las cantidades en cero no es una cosecha', () => {
    const enCero = datos({ renglones: [renglon({ cantidad: '0' })] });

    expect(() => Cosecha.registrar(identidad(), enCero)).toThrow(CosechaInvalida);
  });

  it('medir por volumen pide volumen y densidad, y medir de otra forma no los admite', () => {
    const sinDensidad = datos({ renglones: [renglon({ metodoDeMedicion: 'volumen', volumenM3: '100' })] });
    const densidadSobrante = datos({ renglones: [renglon({ densidadTM3: '0.6' })] });
    const densidadFueraDeRango = datos({
      renglones: [renglon({ metodoDeMedicion: 'volumen', volumenM3: '100', densidadTM3: '3' })],
    });

    expect(() => Cosecha.registrar(identidad(), sinDensidad)).toThrow(CosechaInvalida);
    expect(() => Cosecha.registrar(identidad(), densidadSobrante)).toThrow(CosechaInvalida);
    expect(() => Cosecha.registrar(identidad(), densidadFueraDeRango)).toThrow(CosechaInvalida);
  });

  it('la cantidad medida no puede ser menor que la que entra, y la humedad y la merma van en rango', () => {
    const brutaMenor = datos({ renglones: [renglon({ cantidadBruta: '5.0000' })] });
    const humedad = datos({ renglones: [renglon({ humedadPct: '101' })] });
    const merma = datos({ renglones: [renglon({ mermaNormalPct: '95' })] });

    for (const invalida of [brutaMenor, humedad, merma])
      expect(() => Cosecha.registrar(identidad(), invalida)).toThrow(CosechaInvalida);
  });

  it('anula una sola vez, con motivo y no antes de la cosecha', () => {
    const cosecha = Cosecha.registrar(identidad(), datos());

    expect(() => cosecha.anular({ fecha: '2026-05-01', motivo: 'Error' })).toThrow(CosechaInvalida);
    expect(() => cosecha.anular({ fecha: '2026-06-02', motivo: '  ' })).toThrow(CosechaInvalida);
    cosecha.anular({ fecha: '2026-06-02', motivo: ' Se pesó mal ' });

    expect(cosecha.instantanea().anulacion).toEqual({ fecha: '2026-06-02', motivo: 'Se pesó mal' });
    expect(() => cosecha.anular({ fecha: '2026-06-03', motivo: 'otra' })).toThrow(CosechaYaAnulada);
  });
});
