import { describe, expect, it } from 'vitest';
import { operadorDePrueba, UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { CorteDeCabezas } from '../../../dominio/cabezas-del-hato.js';
import type { AnimalParaRevisarCategoria } from '../../../dominio/categoria-contra-la-edad.js';
import { CabezasDelHatoFijas } from '../../../pruebas/dobles-de-conteos.js';
import { ConfiguracionDeGanaderiaFija } from '../../../pruebas/dobles-de-ganaderia.js';
import { RevisarCierreDeCargaEnGanaderia } from './revisar-cierre-de-carga-en-ganaderia.js';

const corte = (cabezas: number): CorteDeCabezas => ({
  ...{ localidadId: 'f1', especie: 'bovino', categoria: 'vaca', propiedad: 'propio' },
  cabezas,
});

const animal = (cambios: Partial<AnimalParaRevisarCategoria>): AnimalParaRevisarCategoria => ({
  ...{ especie: 'bovino', sexo: 'hembra', castrado: false, proposito: 'cria', partos: 0 },
  ...{
    fechaDeNacimiento: '2025-01-01',
    categoria: 'novilla',
    arete: 'A-1',
    localidadId: 'f1',
    nacimientoEstimado: false,
  },
  ...cambios,
});

const revisar = (cortes: CorteDeCabezas[], sinPeso: number, animales: AnimalParaRevisarCategoria[] = []) => {
  const hato = new CabezasDelHatoFijas();
  hato.cortes = cortes;
  const caso = new RevisarCierreDeCargaEnGanaderia({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    hato,
    lecturas: { sinPesoAlAlta: async () => sinPeso, animalesDelCorte: async () => animales },
    configuracion: new ConfiguracionDeGanaderiaFija(),
    localidades: {
      exigir: async () => undefined,
      listar: async () => [{ id: 'f1', codigo: 'F1', nombre: 'La Esperanza' }],
    },
  });
  return { hato, resultado: caso.ejecutar(operadorDePrueba(), { fechaDeInicio: '2026-07-01' }) };
};

describe('RevisarCierreDeCargaEnGanaderia', () => {
  it('sin cabezas al corte no responde', async () => {
    expect(await revisar([], 0).resultado).toBeNull();
  });

  it('cuenta las cabezas al día anterior al inicio y avisa de las que no tienen peso al alta', async () => {
    const { hato, resultado } = revisar([corte(3), corte(2)], 4);

    const revision = await resultado;

    expect(hato.fechasPedidas).toEqual(['2026-06-30']);
    expect(revision?.resumen).toBe('Propias: 5 (de ellas en sociedad: 0) · De terceros en la finca: 0 al 30/06/2026');
    expect(revision?.cifras[0]).toMatchObject({ clave: 'cabezas_en_el_hato', valor: '5' });
    expect(revision?.hallazgos).toEqual([
      expect.objectContaining({ codigo: 'animales_sin_peso_al_alta', nivel: 'aviso' }),
    ]);
  });

  it('separa lo propio, lo propio en sociedad y el ganado de terceros en la finca', async () => {
    const cortes = [
      corte(3),
      { ...corte(2), propiedad: 'en_sociedad' as const },
      { ...corte(4), propiedad: 'de_tercero' as const },
    ];

    const revision = await revisar(cortes, 0).resultado;

    expect(revision?.resumen).toBe('Propias: 5 (de ellas en sociedad: 2) · De terceros en la finca: 4 al 30/06/2026');
    expect(revision?.cifras.map((c) => [c.clave, c.valor])).toEqual([
      ['cabezas_en_el_hato', '5'],
      ['cabezas_en_sociedad', '2'],
      ['cabezas_de_terceros', '4'],
    ]);
  });

  it('solo con ganado de terceros también responde, y sin nada no dice nada', async () => {
    const soloTerceros = [{ ...corte(4), propiedad: 'de_tercero' as const }];

    expect((await revisar(soloTerceros, 0).resultado)?.cifras[0]?.valor).toBe('0');
  });

  it('sin animales sin peso no hay hallazgos', async () => {
    expect((await revisar([corte(1)], 0).resultado)?.hallazgos).toEqual([]);
  });

  it('avisa por separado de cada clase de categoría dudosa, con el arete y la finca, sin pedir motivo', async () => {
    const animales = [
      animal({}),
      animal({ categoria: 'ternera', arete: 'A-2' }),
      animal({ categoria: 'vaca', fechaDeNacimiento: '2026-03-01', arete: 'A-3' }),
      animal({ sexo: 'macho', categoria: 'novillo', arete: 'A-4' }),
    ];

    const revision = await revisar([corte(4)], 0, animales).resultado;

    expect(revision?.hallazgos.map((h) => [h.codigo, h.nivel])).toEqual([
      ['adulto_registrado_como_cria', 'aviso'],
      ['cria_registrada_como_adulta', 'aviso'],
      ['novillo_sin_marcar_castrado', 'aviso'],
    ]);
    expect(revision?.hallazgos[0]?.mensaje).toContain('A-2 (La Esperanza)');
    expect(revision?.hallazgos[0]?.mensaje).toContain('1 animal:');
  });

  it('un destete tardío dentro de la tolerancia no avisa', async () => {
    const tardio = animal({ categoria: 'ternera', fechaDeNacimiento: '2025-09-01' });

    expect((await revisar([corte(1)], 0, [tardio]).resultado)?.hallazgos).toEqual([]);
  });

  it('con categorías acordes a la edad no avisa', async () => {
    expect((await revisar([corte(1)], 0, [animal({})]).resultado)?.hallazgos).toEqual([]);
  });
});
