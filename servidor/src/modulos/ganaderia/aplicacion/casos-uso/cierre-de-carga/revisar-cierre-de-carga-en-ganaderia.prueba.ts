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
  ...{ fechaDeNacimiento: '2025-01-01', categoria: 'novilla' },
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
    expect(revision?.resumen).toBe('5 cabezas en el hato al 30/06/2026');
    expect(revision?.cifras[0]).toMatchObject({ clave: 'cabezas_en_el_hato', valor: '5' });
    expect(revision?.hallazgos).toEqual([
      expect.objectContaining({ codigo: 'animales_sin_peso_al_alta', nivel: 'aviso' }),
    ]);
  });

  it('sin animales sin peso no hay hallazgos', async () => {
    expect((await revisar([corte(1)], 0).resultado)?.hallazgos).toEqual([]);
  });

  it('avisa de los animales con una categoría que no corresponde a su edad', async () => {
    const animales = [
      animal({}),
      animal({ categoria: 'ternera' }),
      animal({ categoria: 'vaca', fechaDeNacimiento: '2026-03-01' }),
    ];

    const revision = await revisar([corte(3)], 0, animales).resultado;

    expect(revision?.hallazgos).toEqual([
      expect.objectContaining({
        codigo: 'categoria_no_corresponde_a_la_edad',
        nivel: 'aviso',
        mensaje: expect.stringContaining('2 animales tienen'),
      }),
    ]);
  });

  it('con categorías acordes a la edad no avisa', async () => {
    expect((await revisar([corte(1)], 0, [animal({})]).resultado)?.hallazgos).toEqual([]);
  });
});
