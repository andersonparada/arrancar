import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  RelojFijo,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { GrupoDeAnimales } from '../../../dominio/carga-animal.js';
import { ParcelaConAnimales, ParcelaConHistoriaGanadera, PotreroInvalido } from '../../../dominio/potrero.js';
import { ConfiguracionDeGanaderiaFija } from '../../../pruebas/dobles-de-ganaderia.js';
import type { FilaDePotrero } from '../../dto/potrero.dto.js';
import type { ConsultasPotreros } from '../../puertos/consultas-potreros.js';
import type { RepositorioPotreros } from '../../puertos/repositorio-potreros.js';
import { AnimalesEnParcela } from './animales-en-parcela.js';
import { GuardarPotrero } from './guardar-potrero.js';
import { ListarPotreros } from './listar-potreros.js';
import { ObtenerPotrero } from './obtener-potrero.js';
import { RechazarParcelaConAnimales } from './rechazar-parcela-con-animales.js';

const operador = operadorDePrueba();
const PARCELA = randomUUID();
const FINCA = randomUUID();

const sinDatos = {
  tipoDePasto: null,
  fuenteDeAgua: null,
  capacidadUa: null,
  diasDeDescanso: null,
  observaciones: null,
};

/** Una sola parcela con 20 vacas y 10 pollos; guarda lo que se le pide. */
class PotrerosEnMemoria implements RepositorioPotreros, ConsultasPotreros {
  fila: FilaDePotrero = {
    ...sinDatos,
    parcelaId: PARCELA,
    codigo: 'P-1',
    nombre: 'Potrero 1',
    activo: true,
    localidadId: FINCA,
    localidadNombre: 'Finca',
    superficieUtilM2: '40000.00',
  };
  grupos: GrupoDeAnimales[] = [
    { especie: 'bovino', categoria: 'vaca', cabezas: 20 },
    { especie: 'ave', categoria: 'gallina', cabezas: 10 },
  ];
  conHistoria = false;
  localidadGuardada: string | null = null;

  async guardar({ localidadId, datos }: Parameters<RepositorioPotreros['guardar']>[0]) {
    this.fila = { ...this.fila, ...datos };
    this.localidadGuardada = localidadId;
  }
  async listar() {
    return [this.fila];
  }
  async obtener(parcelaId: string) {
    if (parcelaId !== PARCELA) throw new RecursoNoEncontrado('El potrero');
    return this.fila;
  }
  dePastoreo = new Set([PARCELA]);
  async parcelasDePastoreo() {
    return this.dePastoreo;
  }
  async gruposActuales() {
    return new Map([[PARCELA, this.grupos]]);
  }
  async gruposEnFecha() {
    return this.grupos;
  }
  async hayAnimalesDesde() {
    return this.grupos.length > 0;
  }
  async tuvoAnimales() {
    return this.conHistoria || this.grupos.length > 0;
  }
}

let potreros: PotrerosEnMemoria;

const dependencias = () => ({
  unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
  repositorio: potreros,
  consultas: potreros,
  configuracion: new ConfiguracionDeGanaderiaFija(),
  reloj: new RelojFijo('2026-12-01'),
  parcelas: {
    potreroEnFecha: async (_operador: unknown, parcelaId: string) => {
      if (parcelaId !== PARCELA) throw new RecursoNoEncontrado('La parcela');
      return { localidadId: FINCA, nombre: 'P1', activa: true, superficieUtilM2: '40000.00', uso: 'pastoreo' };
    },
  },
});

beforeEach(() => {
  potreros = new PotrerosEnMemoria();
});

describe('potreros', () => {
  it('marca como de pastoreo solo las parcelas que las consultas dicen', async () => {
    const [de] = await new ListarPotreros(dependencias()).ejecutar(operador);
    potreros.dePastoreo = new Set();
    const [sin] = await new ListarPotreros(dependencias()).ejecutar(operador);

    expect([de!.dePastoreo, sin!.dePastoreo]).toEqual([true, false]);
  });

  it('la lista trae la carga: solo pastorean las vacas, 20 × 450 kg ÷ 450 en 4 ha', async () => {
    const [potrero] = await new ListarPotreros(dependencias()).ejecutar(operador);

    expect(potrero).toMatchObject({ cabezas: 20, unidadesAnimal: 20, cargaUaPorHa: 5 });
  });

  it('guardar crea los datos con la finca de la parcela y devuelve la carga', async () => {
    const guardado = await new GuardarPotrero(dependencias()).ejecutar(operador, {
      parcelaId: PARCELA,
      solicitud: { ...sinDatos, tipoDePasto: 'Brachiaria', capacidadUa: '30.00' },
    });

    expect(guardado).toMatchObject({ tipoDePasto: 'Brachiaria', capacidadUa: '30.00', cabezas: 20 });
    expect(potreros.localidadGuardada).toBe(FINCA);
  });

  it('guardar rechaza datos inválidos y parcelas que no se ven', async () => {
    const guardar = new GuardarPotrero(dependencias());

    await expect(
      guardar.ejecutar(operador, { parcelaId: PARCELA, solicitud: { ...sinDatos, diasDeDescanso: 0 } }),
    ).rejects.toBeInstanceOf(PotreroInvalido);
    await expect(guardar.ejecutar(operador, { parcelaId: randomUUID(), solicitud: sinDatos })).rejects.toBeInstanceOf(
      RecursoNoEncontrado,
    );
  });

  it('obtener un potrero ajeno no lo encuentra', async () => {
    await expect(new ObtenerPotrero(dependencias()).ejecutar(operador, randomUUID())).rejects.toBeInstanceOf(
      RecursoNoEncontrado,
    );
  });

  it('la orden de animales en la parcela responde cabezas y unidades', async () => {
    const respuesta = await new AnimalesEnParcela(dependencias()).ejecutar(operador, {
      parcelaId: PARCELA,
      fecha: '2026-11-01',
    });

    expect(respuesta).toEqual({ cabezas: 20, unidadesAnimal: 20 });
  });

  it('una parcela con animales no se inactiva ni se elimina; vacía y sin historia, sí', async () => {
    const escucha = new RechazarParcelaConAnimales(dependencias());

    await expect(escucha.alInactivar({ parcelaId: PARCELA, fecha: '2026-12-01' })).rejects.toBeInstanceOf(
      ParcelaConAnimales,
    );
    await expect(escucha.alEliminar({ parcelaId: PARCELA })).rejects.toBeInstanceOf(ParcelaConHistoriaGanadera);

    potreros.grupos = [];
    await expect(escucha.alInactivar({ parcelaId: PARCELA, fecha: '2026-12-01' })).resolves.toBeUndefined();
    await expect(escucha.alEliminar({ parcelaId: PARCELA })).resolves.toBeUndefined();
    potreros.conHistoria = true;
    await expect(escucha.alEliminar({ parcelaId: PARCELA })).rejects.toBeInstanceOf(ParcelaConHistoriaGanadera);
  });
});
