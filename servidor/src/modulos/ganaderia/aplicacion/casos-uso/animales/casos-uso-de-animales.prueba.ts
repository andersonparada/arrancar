import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { EspecieNoHabilitada } from '../../../dominio/habilitacion-de-especies.js';
import {
  AnimalConHistoria,
  FechaAnteriorALaVigente,
  PotreroObligatorio,
} from '../../../dominio/errores-de-animales.js';
import { dependenciasDeAnimalesEnMemoria } from '../../../pruebas/dobles-de-animales.js';
import { ConfiguracionDeGanaderiaFija } from '../../../pruebas/dobles-de-ganaderia.js';
import type { SolicitudDeAltaDeAnimal } from '../../dto/solicitudes-de-animal.dto.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { AnimalDeOtraFincaQueElLote, EspecieDistintaDelLote } from '../../../dominio/errores-de-lotes.js';
import { Lote } from '../../../dominio/lote.js';
import { DarDeAltaAnimal } from './dar-de-alta-animal.js';
import { EditarAnimal } from './editar-animal.js';
import { EliminarAnimal } from './eliminar-animal.js';
import { ReclasificarAnimal } from './reclasificar-animal.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeAltaDeAnimal> = {}): SolicitudDeAltaDeAnimal => ({
  arete: 'A-1',
  diio: null,
  nombre: null,
  especie: 'bovino',
  sexo: 'hembra',
  castrado: false,
  razaId: null,
  detalleDeRaza: null,
  fechaDeNacimiento: '2022-03-01',
  nacimientoEstimado: false,
  madreId: null,
  padreId: null,
  padreExterno: null,
  registroGenealogico: null,
  observaciones: null,
  origen: 'inventario_inicial',
  detalleDeOrigen: null,
  categoria: 'vaca',
  proposito: 'cria',
  localidadId: 'finca',
  parcelaId: null,
  fechaDeAlta: '2026-09-01',
  fierroId: null,
  fierroAjeno: 'Fierro X',
  propiedad: 'propio',
  propietarioId: null,
  propietario: null,
  porcentajePropio: null,
  ...cambios,
});

describe('dar de alta un animal', () => {
  it('abre su historia, guarda el animal y publica un solo evento con una cabeza', async () => {
    const { dependencias, repositorio, historiales, publicadorDeEventos } = dependenciasDeAnimalesEnMemoria();

    const alta = await new DarDeAltaAnimal(dependencias).ejecutar(operador, solicitud());

    expect(repositorio.animales.size).toBe(1);
    expect(alta.animal.arete).toBe('A-1');
    expect(historiales.categorias).toEqual([expect.objectContaining({ motivo: 'alta', hasta: null })]);
    expect(historiales.propiedades).toHaveLength(1);
    expect(historiales.ubicaciones).toHaveLength(1);
    expect(historiales.fierros).toHaveLength(1);
    expect(publicadorDeEventos.nombres()).toEqual(['ganaderia.animales_dados_de_alta']);
  });

  it('sin categoría la propone por la edad', async () => {
    const { dependencias, repositorio } = dependenciasDeAnimalesEnMemoria();

    await new DarDeAltaAnimal(dependencias).ejecutar(
      operador,
      solicitud({ categoria: null, fechaDeNacimiento: '2026-08-01' }),
    );

    expect([...repositorio.animales.values()][0]!.instantanea().categoria).toBe('ternera');
  });

  it('sin categoría la propone con la edad que tenía a la fecha de alta, no la de hoy', async () => {
    const { dependencias, repositorio, historiales } = dependenciasDeAnimalesEnMemoria();

    await new DarDeAltaAnimal(dependencias).ejecutar(
      operador,
      solicitud({ categoria: null, fechaDeNacimiento: '2025-01-01', fechaDeAlta: '2025-03-01' }),
    );

    expect([...repositorio.animales.values()][0]!.instantanea().categoria).toBe('ternera');
    expect(historiales.categorias[0]).toMatchObject({ categoria: 'ternera', desde: '2025-03-01' });
  });

  it('una especie no habilitada no se da de alta', async () => {
    const { dependencias } = dependenciasDeAnimalesEnMemoria({
      configuracion: new ConfiguracionDeGanaderiaFija(['bubalino']),
    });

    await expect(new DarDeAltaAnimal(dependencias).ejecutar(operador, solicitud())).rejects.toThrow(
      EspecieNoHabilitada,
    );
  });

  it('si la empresa pide el potrero, sin él no se da de alta y con él sí', async () => {
    const configuracion = new ConfiguracionDeGanaderiaFija();
    configuracion.exigePotrero = true;
    const { dependencias, repositorio } = dependenciasDeAnimalesEnMemoria({
      configuracion,
      parcelas: {
        potreroEnFecha: async () => ({
          localidadId: 'finca',
          nombre: 'P1',
          activa: true,
          superficieUtilM2: null,
          uso: 'pastoreo',
        }),
      },
    });
    const alta = new DarDeAltaAnimal(dependencias);

    await expect(alta.ejecutar(operador, solicitud())).rejects.toThrow(PotreroObligatorio);
    expect(repositorio.animales.size).toBe(0);
    await alta.ejecutar(operador, solicitud({ parcelaId: 'p1' }));
    expect(repositorio.animales.size).toBe(1);
  });

  it('el ganado de un tercero entra con origen recibido_de_tercero', async () => {
    const { dependencias, repositorio } = dependenciasDeAnimalesEnMemoria();

    await new DarDeAltaAnimal(dependencias).ejecutar(
      operador,
      solicitud({ propiedad: 'de_tercero', propietario: 'Don Juan' }),
    );

    expect([...repositorio.animales.values()][0]!.instantanea().origen).toBe('recibido_de_tercero');
  });
});

describe('reclasificar y eliminar', () => {
  it('reclasificar cierra la categoría anterior un día antes y abre la nueva', async () => {
    const { dependencias, historiales, publicadorDeEventos } = dependenciasDeAnimalesEnMemoria();
    const alta = await new DarDeAltaAnimal(dependencias).ejecutar(operador, solicitud());

    await new ReclasificarAnimal(dependencias).ejecutar(operador, {
      animalId: alta.animal.id,
      solicitud: { categoria: 'vaca', proposito: 'leche', fecha: '2026-09-10', motivo: 'manual' },
    });

    expect(historiales.categorias.map((c) => [c.desde, c.hasta])).toEqual([
      ['2026-09-01', '2026-09-09'],
      ['2026-09-10', null],
    ]);
    expect(publicadorDeEventos.nombres()).toContain('ganaderia.animal_reclasificado');
  });

  it('no reclasifica con fecha anterior o igual a la vigente', async () => {
    const { dependencias } = dependenciasDeAnimalesEnMemoria();
    const alta = await new DarDeAltaAnimal(dependencias).ejecutar(operador, solicitud());

    await expect(
      new ReclasificarAnimal(dependencias).ejecutar(operador, {
        animalId: alta.animal.id,
        solicitud: { categoria: 'vaca', proposito: 'leche', fecha: '2026-09-01', motivo: 'manual' },
      }),
    ).rejects.toThrow(FechaAnteriorALaVigente);
  });

  it('eliminar sin historia deja la auditoría con la ficha; con historia no deja eliminar', async () => {
    const { dependencias, repositorio, auditoria, publicadorDeEventos } = dependenciasDeAnimalesEnMemoria();
    const limpio = await new DarDeAltaAnimal(dependencias).ejecutar(operador, solicitud());
    await new EliminarAnimal(dependencias).ejecutar(operador, limpio.animal.id);
    const conHistoria = await new DarDeAltaAnimal(dependencias).ejecutar(operador, solicitud({ arete: 'A-2' }));
    await new ReclasificarAnimal(dependencias).ejecutar(operador, {
      animalId: conHistoria.animal.id,
      solicitud: { categoria: 'vaca', proposito: 'leche', fecha: '2026-09-10', motivo: 'manual' },
    });

    expect(repositorio.animales.has(limpio.animal.id)).toBe(false);
    expect(auditoria.acciones()).toEqual(['ganaderia.animales:eliminar']);
    expect(publicadorDeEventos.nombres()).toContain('ganaderia.alta_anulada');
    await expect(new EliminarAnimal(dependencias).ejecutar(operador, conHistoria.animal.id)).rejects.toThrow(
      AnimalConHistoria,
    );
  });
});

describe('editar un animal', () => {
  it('corregir la fecha de alta anula el alta publicada y publica la corregida', async () => {
    const { dependencias, publicadorDeEventos } = dependenciasDeAnimalesEnMemoria();
    const alta = await new DarDeAltaAnimal(dependencias).ejecutar(operador, solicitud());

    await new EditarAnimal(dependencias).ejecutar(operador, {
      animalId: alta.animal.id,
      solicitud: { ...solicitud({ fechaDeAlta: '2026-08-20' }), categoria: null },
    });

    expect(publicadorDeEventos.nombres()).toEqual([
      'ganaderia.animales_dados_de_alta',
      'ganaderia.alta_anulada',
      'ganaderia.animales_dados_de_alta',
    ]);
  });

  it('un cambio que no toca el alta no publica nada', async () => {
    const { dependencias, publicadorDeEventos } = dependenciasDeAnimalesEnMemoria();
    const alta = await new DarDeAltaAnimal(dependencias).ejecutar(operador, solicitud());

    await new EditarAnimal(dependencias).ejecutar(operador, {
      animalId: alta.animal.id,
      solicitud: { ...solicitud({ nombre: 'Luna' }), categoria: null },
    });

    expect(publicadorDeEventos.nombres()).toEqual(['ganaderia.animales_dados_de_alta']);
  });
});

describe('dar de alta un animal en un lote', () => {
  const nuevoLote = (cambios: Partial<Parameters<typeof Lote.crear>[1]> = {}) =>
    Lote.crear(Identificador.desde(operador.empresaId), {
      codigo: 'L1',
      nombre: 'Lote 1',
      localidadId: 'finca',
      especie: 'bovino',
      finalidad: 'engorde',
      fechaDeInicio: '2026-01-01',
      pesoMetaKg: null,
      gdpMetaKg: null,
      fechaObjetivo: null,
      observaciones: null,
      ...cambios,
    });

  it('crea la pertenencia desde la fecha de alta y copia el lote al animal', async () => {
    const { dependencias, lotes, pertenencias } = dependenciasDeAnimalesEnMemoria();
    const lote = nuevoLote();
    await lotes.agregar(lote);

    const alta = await new DarDeAltaAnimal(dependencias).ejecutar(operador, solicitud({ loteId: lote.id.valor }));

    expect(pertenencias.animales.get(alta.animal.id)).toMatchObject({
      loteId: lote.id.valor,
      desdeEnLote: '2026-09-01',
    });
  });

  it('rechaza un lote que no se ve, de otra finca, de otra especie o que empezó después del alta', async () => {
    const { dependencias, lotes } = dependenciasDeAnimalesEnMemoria();
    const alta = new DarDeAltaAnimal(dependencias);
    const lejano = nuevoLote({ localidadId: 'otra-finca' });
    const bufalo = nuevoLote({ especie: 'bubalino' });
    const futuro = nuevoLote({ fechaDeInicio: '2026-10-01' });
    for (const lote of [lejano, bufalo, futuro]) await lotes.agregar(lote);
    const conLote = (loteId: string) => alta.ejecutar(operador, solicitud({ loteId }));

    await expect(conLote(Identificador.nuevo().valor)).rejects.toThrow(RecursoNoEncontrado);
    await expect(conLote(lejano.id.valor)).rejects.toThrow(AnimalDeOtraFincaQueElLote);
    await expect(conLote(bufalo.id.valor)).rejects.toThrow(EspecieDistintaDelLote);
    await expect(conLote(futuro.id.valor)).rejects.toThrow(FechaAnteriorALaVigente);
  });
});
