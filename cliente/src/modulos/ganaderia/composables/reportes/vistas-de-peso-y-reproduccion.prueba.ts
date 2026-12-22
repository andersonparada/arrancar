import { describe, expect, it } from 'vitest';
import type {
  GanadoAjeno,
  GananciaDePeso,
  IndicadoresDeUnaEspecie,
  IndicadoresReproductivos,
} from '../../servicios/reportes.api';
import type { LoteConAvance } from '../../servicios/lotes.api';
import { UNIDADES_GUARDADAS, type UnidadesDeReporte } from './unidades-de-reporte';
import { vistaDeGanadoAjeno } from './vista-de-ganado-ajeno';
import { textoDeProyeccion, vistaDeGananciaDePeso } from './vista-de-ganancia-de-peso';
import { avisoDeTrasladadas, vistaDeIndicadores } from './vista-de-indicadores';

const ajeno: GanadoAjeno = {
  desde: '2026-01-01',
  hasta: '2026-01-31',
  dias: 31,
  soloFincasAsignadas: false,
  totalDeCabezasDia: 310,
  totalDeCabezasMes: 10.33,
  totalDeCriasAlPie: 31,
  filas: [
    {
      localidadId: 'f1',
      localidadNombre: 'La Esperanza',
      propietario: 'Juan Pérez',
      propiedad: 'de_tercero',
      porcentajePropio: null,
      cabezas: 10,
      cabezasDia: 310,
      cabezasMes: 10.33,
      criasAlPie: 31,
      porCategoria: [{ categoria: 'vaca', cabezasDia: 279 }],
      animales: [
        { animalId: 'a1', arete: '0123', entrada: '2026-01-01', salida: null, cabezasDia: 31, criasAlPie: 0 },
        { animalId: 'a2', arete: null, entrada: '2026-01-05', salida: '2026-01-20', cabezasDia: 15, criasAlPie: 15 },
      ],
    },
  ],
};

describe('ganado ajeno en la finca', () => {
  it('pone el total con cabezas-día, cabezas-mes y crías al pie, y explica cómo se cuentan los días', () => {
    const vista = vistaDeGanadoAjeno(ajeno);
    const resumen = vista.secciones[0]!;
    expect(resumen.filas.at(-1)).toMatchObject({
      tono: 'total',
      celdas: { cabezasDia: 310, cabezasMes: 10.33, criasAlPie: 31 },
    });
    expect(resumen.filas[0]!.celdas.porCategoria).toBe('Vaca: 279');
    expect(vista.avisos.join(' ')).toMatch(/cuentan el de entrada y no el de salida/);
    expect(vista.cifras.map((c) => c.etiqueta)).toContain('Crías al pie (cabezas-día)');
  });

  it('el detalle por animal dice «Sigue en la finca» y «Sin arete»', () => {
    const detalle = vistaDeGanadoAjeno(ajeno).secciones[1]!;
    expect(detalle.filas[0]!.celdas).toMatchObject({ arete: '0123', salida: 'Sigue en la finca' });
    expect(detalle.filas[1]!.celdas).toMatchObject({ arete: 'Sin arete', salida: '2026-01-20' });
  });

  it('sin ganado de otros dice que no hubo y no inventa el detalle', () => {
    const vista = vistaDeGanadoAjeno({ ...ajeno, filas: [], totalDeCabezasDia: 0 });
    expect(vista.secciones).toHaveLength(1);
    expect(vista.secciones[0]!.vacio).toMatch(/No hubo ganado de otros/);
  });
});

const lote = (avance: Partial<LoteConAvance['avance']> = {}): LoteConAvance => ({
  id: 'l1',
  codigo: 'L-1',
  nombre: 'Levante 1',
  localidadId: 'f1',
  localidadNombre: 'La Esperanza',
  especie: 'bovino',
  finalidad: 'levante',
  fechaDeInicio: '2026-01-01',
  pesoMetaKg: '400',
  gdpMetaKg: '0.8',
  fechaObjetivo: null,
  estado: 'abierto',
  fechaDeCierre: null,
  observaciones: null,
  cabezas: 20,
  avance: {
    pesoPromedioKg: 310,
    fechaDelUltimoPeso: '2026-12-01',
    gananciaDiariaKg: 0.7,
    porcentajeDeLaMetaDePeso: 77.5,
    porcentajeDeLaMetaDeGanancia: 87.5,
    proyeccion: { dias: 130, fecha: '2027-04-10' },
    ...avance,
  },
});

const ganancia = (): GananciaDePeso => ({
  desde: '2026-01-01',
  hasta: '2026-12-15',
  soloFincasAsignadas: true,
  lotes: [lote()],
  animales: [
    {
      animalId: 'a1',
      arete: '0123',
      categoria: 'novillo',
      loteNombre: null,
      localidadNombre: 'La Esperanza',
      pesajes: 1,
      fechaInicial: '2026-03-01',
      pesoInicialKg: 200,
      fechaFinal: '2026-03-01',
      pesoFinalKg: 200,
      dias: 0,
      gananciaDiariaKg: null,
    },
  ],
});

describe('ganancia de peso', () => {
  it('dice «Sin lote» cuando el lote viene nulo y deja la ganancia sin dato', () => {
    const animal = vistaDeGananciaDePeso(ganancia(), UNIDADES_GUARDADAS).secciones[1]!.filas[0]!;
    expect(animal.celdas).toMatchObject({ lote: 'Sin lote', gdp: null, categoria: 'Novillo' });
  });

  it('muestra el avance del lote contra su plan y cuándo llegaría a la meta', () => {
    const lotes = vistaDeGananciaDePeso(ganancia(), UNIDADES_GUARDADAS).secciones[0]!;
    expect(lotes.filas[0]!.celdas).toMatchObject({
      lote: 'Levante 1 (L-1)',
      metaDePeso: 77.5,
      llegaria: 'en 130 días',
    });
  });

  it('muestra el peso y la ganancia diaria en libras, con la unidad en cada encabezado', () => {
    const libras: UnidadesDeReporte = { ...UNIDADES_GUARDADAS, peso: 'lb' };
    const [lotes, animales] = vistaDeGananciaDePeso(ganancia(), libras).secciones;
    expect(lotes!.filas[0]!.celdas).toMatchObject({ peso: 683.43, gdp: 1.54 });
    expect(lotes!.columnas.map((c) => c.titulo)).toEqual(
      expect.arrayContaining(['Peso promedio (lb)', 'Ganancia diaria (lb/día)']),
    );
    expect(animales!.filas[0]!.celdas).toMatchObject({ inicial: 440.92, final: 440.92 });
    expect(animales!.columnas.map((c) => c.titulo)).toEqual(
      expect.arrayContaining(['Peso inicial (lb)', 'Peso final (lb)', 'Ganancia diaria (lb/día)']),
    );
  });

  it('en kilos deja las cifras guardadas y lo dice en los encabezados', () => {
    const [lotes] = vistaDeGananciaDePeso(ganancia(), UNIDADES_GUARDADAS).secciones;
    expect(lotes!.filas[0]!.celdas).toMatchObject({ peso: 310, gdp: 0.7 });
    expect(lotes!.columnas.map((c) => c.titulo)).toContain('Ganancia diaria (kg/día)');
  });

  it('dice «Ya la alcanzó» con cero días y nada sin proyección', () => {
    expect(textoDeProyeccion({ dias: 0, fecha: '2026-12-15' })).toBe('Ya la alcanzó');
    expect(textoDeProyeccion(null)).toBe('');
  });

  it('avisa del alcance y de los animales sin ganancia diaria', () => {
    const avisos = vistaDeGananciaDePeso(ganancia(), UNIDADES_GUARDADAS).avisos.join(' ');
    expect(avisos).toMatch(/Solo las fincas asignadas/);
    expect(avisos).toMatch(/un solo pesaje/);
  });
});

const especie = (cambios: Partial<IndicadoresDeUnaEspecie> = {}): IndicadoresDeUnaEspecie => ({
  especie: 'bovino',
  vientres: 40,
  vientresPromedio: 38.5,
  partosConCriaViva: 30,
  abortos: 1,
  rotuloDeNatalidad: 'Parición con cría viva',
  natalidadPorcentaje: 77.9,
  intervaloEntrePartosDias: 410,
  hembrasConIntervalo: 22,
  intervalosAtipicos: 2,
  diasAbiertos: 120,
  hembrasConDiasAbiertos: 18,
  diasAbiertosAtipicos: 1,
  vacasVaciasEnAlerta: 4,
  serviciosPorConcepcion: 1.8,
  hembrasConServiciosPorConcepcion: 18,
  edadAlPrimerPartoMeses: null,
  hembrasConEdadAlPrimerParto: 0,
  ...cambios,
});

const indicadores = (cambios: Partial<IndicadoresReproductivos> = {}): IndicadoresReproductivos => ({
  desde: '2026-01-01',
  hasta: '2026-12-15',
  soloFincasAsignadas: false,
  notaDeNatalidad: 'La natalidad se interpreta sobre 12 meses: la cifra de un período menor no se anualiza.',
  hembrasTrasladadas: 0,
  topes: { diasMaximosDeIntervalo: 1095, diasMaximosAbiertos: 730, diasDeAlerta: 150 },
  porEspecie: [especie()],
  ...cambios,
});

describe('indicadores reproductivos', () => {
  it('rotula los vientres por lo que son: el promedio primero y las hembras que pasaron por el período', () => {
    const filas = vistaDeIndicadores(indicadores()).secciones[0]!.filas;
    expect(filas[0]!.celdas).toMatchObject({
      indicador: 'Vientres promedio del período (base de la natalidad)',
      valor: 38.5,
    });
    expect(filas[1]!.celdas).toMatchObject({ indicador: 'Hembras de vientre que pasaron por el período', valor: 40 });
    expect(filas.map((f) => f.celdas.indicador).join(' ')).not.toMatch(/al cierre/);
  });

  it('manda a Existencias para la existencia al cierre', () => {
    expect(vistaDeIndicadores(indicadores()).avisos.join(' ')).toMatch(/Existencias de ganado a una fecha/);
  });

  it('pone las hembras y los atípicos al lado de cada promedio', () => {
    const filas = vistaDeIndicadores(indicadores()).secciones[0]!.filas;
    const intervalo = filas.find((f) => f.celdas.indicador === 'Intervalo entre partos (días)')!;
    expect(intervalo.celdas).toMatchObject({ valor: 410, hembras: 22, atipicos: 2 });
    const abiertos = filas.find((f) => f.celdas.indicador === 'Días abiertos')!;
    expect(abiertos.celdas).toMatchObject({ valor: 120, hembras: 18, atipicos: 1 });
  });

  it('muestra la alerta de vacas vacías con su tope de días y la marca para revisar', () => {
    const alerta = vistaDeIndicadores(indicadores()).secciones[0]!.filas.at(-1)!;
    expect(alerta.celdas).toMatchObject({
      indicador: 'Vacas vacías con más de 150 días desde su último parto',
      valor: 4,
    });
    expect(alerta.tono).toBe('alerta');
    const sinAlerta = vistaDeIndicadores(indicadores({ porEspecie: [especie({ vacasVaciasEnAlerta: 0 })] }));
    expect(sinAlerta.secciones[0]!.filas.at(-1)!.tono).toBeUndefined();
  });

  it('dice la nota de los 12 meses, que los promedios son de los eventos del período y los topes', () => {
    const avisos = vistaDeIndicadores(indicadores()).avisos.join(' ');
    expect(avisos).toMatch(/se interpreta sobre 12 meses/);
    expect(avisos).toMatch(/eventos del período/);
    expect(avisos).toMatch(/1,095|1\.095/);
  });

  it('la nota de hembras trasladadas solo sale con N mayor que cero', () => {
    expect(avisoDeTrasladadas(0)).toEqual([]);
    expect(avisoDeTrasladadas(1)[0]).toBe(
      'Hubo 1 hembra trasladada entre fincas en el período; lea la natalidad por finca junto con la de la empresa.',
    );
    expect(avisoDeTrasladadas(3)[0]).toMatch(/^Hubo 3 hembras trasladadas entre fincas/);
    expect(vistaDeIndicadores(indicadores({ hembrasTrasladadas: 2 })).avisos.join(' ')).toMatch(
      /2 hembras trasladadas/,
    );
    expect(vistaDeIndicadores(indicadores()).avisos.join(' ')).not.toMatch(/trasladadas/);
  });

  it('sin nota de natalidad no la inventa', () => {
    expect(vistaDeIndicadores(indicadores({ notaDeNatalidad: null })).avisos.join(' ')).not.toMatch(/12 meses/);
  });
});
