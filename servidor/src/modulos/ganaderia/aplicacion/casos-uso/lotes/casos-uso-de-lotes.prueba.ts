import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { CambioSinEfecto } from '../../../dominio/errores-de-animales.js';
import {
  AnimalDeOtraFincaQueElLote,
  EspecieDistintaDelLote,
  LoteCerrado,
  LoteConAnimales,
  LoteInvalido,
} from '../../../dominio/errores-de-lotes.js';
import { FechaFutura } from '../../../dominio/fecha-no-futura.js';
import { EspecieNoHabilitada } from '../../../dominio/habilitacion-de-especies.js';
import { dependenciasDeLotesEnMemoria } from '../../../pruebas/dobles-de-lotes.js';
import { PermisosFijos } from '../../../pruebas/dobles-de-leche.js';
import { PesosRecientesEnMemoria } from '../../../pruebas/dobles-de-pesos-recientes.js';
import { ConfiguracionDeGanaderiaFija } from '../../../pruebas/dobles-de-ganaderia.js';
import type { SolicitudDeLote } from '../../dto/lote.dto.js';
import { ActualizarLote } from './actualizar-lote.js';
import { AgregarAlLote } from './agregar-al-lote.js';
import { CerrarLote } from './cerrar-lote.js';
import { CrearLote } from './crear-lote.js';
import { EliminarLote } from './eliminar-lote.js';
import { ListarLotes } from './listar-lotes.js';
import { ObtenerLote } from './obtener-lote.js';
import { ReabrirLote } from './reabrir-lote.js';
import { SacarDelLote } from './sacar-del-lote.js';

const operador = operadorDePrueba();

const solicitud = (cambios: Partial<SolicitudDeLote> = {}): SolicitudDeLote => ({
  codigo: 'L-01',
  nombre: 'Novillos',
  localidadId: 'finca',
  especie: 'bovino',
  finalidad: 'levante',
  fechaDeInicio: '2026-01-15',
  pesoMetaKg: '450.00',
  gdpMetaKg: '0.850',
  fechaObjetivo: '2026-09-15',
  observaciones: null,
  ...cambios,
});

function escenario() {
  const parte = dependenciasDeLotesEnMemoria();
  const { dependencias } = parte;
  const pesos = new PesosRecientesEnMemoria();
  dependencias.pesos = pesos;
  return {
    ...parte,
    pesos,
    listar: new ListarLotes(dependencias),
    obtener: new ObtenerLote(dependencias),
    crear: new CrearLote(dependencias),
    actualizar: new ActualizarLote(dependencias),
    eliminar: new EliminarLote(dependencias),
    cerrar: new CerrarLote(dependencias),
    reabrir: new ReabrirLote(dependencias),
    agregar: new AgregarAlLote(dependencias),
    sacar: new SacarDelLote(dependencias),
  };
}

let e: ReturnType<typeof escenario>;

beforeEach(() => {
  e = escenario();
});

describe('crear y editar lotes', () => {
  it('registra un lote abierto y aparece en la lista', async () => {
    const creado = await e.crear.ejecutar(operador, solicitud());

    expect(creado).toMatchObject({ estado: 'abierto', cabezas: 0 });
    expect(await e.listar.ejecutar(operador)).toMatchObject([creado]);
  });

  it('la lista trae el avance contra la meta, y vacío si el lote no se ha pesado', async () => {
    const pesado = await e.crear.ejecutar(operador, solicitud({ codigo: 'L-1', nombre: 'Pesado' }));
    const sinPesar = await e.crear.ejecutar(operador, solicitud({ codigo: 'L-2', nombre: 'Sin pesar' }));
    e.pesos.poner(pesado.id, [
      { fecha: '2026-10-01', pesoKg: 300 },
      { fecha: '2026-10-11', pesoKg: 309 },
    ]);

    const [primero, segundo] = await e.listar.ejecutar(operador);

    expect(primero!.id).toBe(pesado.id);
    expect(primero!.avance).toMatchObject({
      pesoPromedioKg: 309,
      fechaDelUltimoPeso: '2026-10-11',
      gananciaDiariaKg: 0.9,
      porcentajeDeLaMetaDePeso: 68.67,
      porcentajeDeLaMetaDeGanancia: 105.88,
      proyeccion: { dias: 157, fecha: '2027-03-17' },
    });
    expect(segundo!.id).toBe(sinPesar.id);
    expect(segundo!.avance).toMatchObject({ pesoPromedioKg: null, gananciaDiariaKg: null, proyeccion: null });
  });

  it('sin `pesajes.ver` la lista no lee los pesajes y el avance va nulo', async () => {
    const creado = await e.crear.ejecutar(operador, solicitud());
    e.pesos.poner(creado.id, [{ fecha: '2026-10-01', pesoKg: 300 }]);
    e.dependencias.permisos = new PermisosFijos(['ganaderia.lotes.ver']);
    const lectura = vi.spyOn(e.pesos, 'deLosLotes');

    const [lote] = await e.listar.ejecutar(operador);

    expect(lectura).not.toHaveBeenCalled();
    expect(lote).toMatchObject({ id: creado.id, avance: null });
  });

  it('exige una finca visible, una especie habilitada y una fecha de inicio no futura', async () => {
    await expect(e.crear.ejecutar(operador, solicitud({ localidadId: 'ajena' }))).rejects.toThrow(RecursoNoEncontrado);
    await expect(e.crear.ejecutar(operador, solicitud({ especie: 'porcino' }))).rejects.toThrow(EspecieNoHabilitada);
    await expect(e.crear.ejecutar(operador, solicitud({ fechaDeInicio: '2027-01-01' }))).rejects.toThrow(FechaFutura);
    await expect(e.crear.ejecutar(operador, solicitud({ codigo: ' ' }))).rejects.toThrow(LoteInvalido);
  });

  it('con una sola especie habilitada rechaza la otra', async () => {
    const solo = dependenciasDeLotesEnMemoria({ configuracion: new ConfiguracionDeGanaderiaFija(['bovino']) });

    await expect(
      new CrearLote(solo.dependencias).ejecutar(operador, solicitud({ especie: 'bubalino' })),
    ).rejects.toThrow(EspecieNoHabilitada);
  });

  it('corrige sus datos y no cambia de finca ni de especie', async () => {
    const creado = await e.crear.ejecutar(operador, solicitud());
    const { localidadId, especie, ...edicion } = solicitud({ nombre: 'Novillos 2' });

    const cambiado = await e.actualizar.ejecutar(operador, { loteId: creado.id, solicitud: edicion });

    expect(cambiado).toMatchObject({ nombre: 'Novillos 2', localidadId, especie });
  });

  it('avisa si no existe o es de otra empresa', async () => {
    await expect(e.obtener.ejecutar(operador, randomUUID())).rejects.toThrow(RecursoNoEncontrado);
  });
});

describe('animales en el lote', () => {
  it('agrega animales del hato, de su especie y su finca, y los saca', async () => {
    const lote = await e.crear.ejecutar(operador, solicitud());
    e.pertenencias.poner({ id: 'a1' });
    e.pertenencias.poner({ id: 'a2' });

    const lleno = await e.agregar.ejecutar(operador, {
      loteId: lote.id,
      solicitud: { animalIds: ['a1', 'a2', 'a1'], fecha: '2026-02-01' },
    });
    expect(lleno.cabezas).toBe(2);

    const vacio = await e.sacar.ejecutar(operador, {
      loteId: lote.id,
      solicitud: { animalIds: ['a1', 'a2'], fecha: '2026-03-01' },
    });
    expect(vacio.cabezas).toBe(0);
  });

  it('rechaza un animal de otra especie, de otra finca o que ya está, y uno que no existe', async () => {
    const lote = await e.crear.ejecutar(operador, solicitud());
    e.pertenencias.poner({ id: 'bufalo', especie: 'bubalino' });
    e.pertenencias.poner({ id: 'lejano', localidadId: 'otra-finca' });
    e.pertenencias.poner({ id: 'a1' });
    const meter = (animalIds: string[]) =>
      e.agregar.ejecutar(operador, { loteId: lote.id, solicitud: { animalIds, fecha: '2026-02-01' } });

    await expect(meter(['bufalo'])).rejects.toThrow(EspecieDistintaDelLote);
    await expect(meter(['lejano'])).rejects.toThrow(AnimalDeOtraFincaQueElLote);
    await meter(['a1']);
    await expect(meter(['a1'])).rejects.toThrow(CambioSinEfecto);
    await expect(meter(['fantasma'])).rejects.toThrow(RecursoNoEncontrado);
  });
});

describe('cerrar, reabrir y eliminar', () => {
  it('no cierra ni elimina un lote con animales; vacío se cierra con su auditoría y se reabre', async () => {
    const lote = await e.crear.ejecutar(operador, solicitud());
    e.pertenencias.poner({ id: 'a1' });
    await e.agregar.ejecutar(operador, { loteId: lote.id, solicitud: { animalIds: ['a1'], fecha: '2026-02-01' } });

    await expect(e.cerrar.ejecutar(operador, { loteId: lote.id, solicitud: { fecha: '2026-06-01' } })).rejects.toThrow(
      LoteConAnimales,
    );
    await expect(e.eliminar.ejecutar(operador, lote.id)).rejects.toThrow(LoteConAnimales);

    await e.sacar.ejecutar(operador, { loteId: lote.id, solicitud: { animalIds: ['a1'], fecha: '2026-03-01' } });
    const cerrado = await e.cerrar.ejecutar(operador, { loteId: lote.id, solicitud: { fecha: '2026-06-01' } });
    expect(cerrado).toMatchObject({ estado: 'cerrado', fechaDeCierre: '2026-06-01' });
    await expect(
      e.agregar.ejecutar(operador, { loteId: lote.id, solicitud: { animalIds: ['a1'], fecha: '2026-07-01' } }),
    ).rejects.toThrow(LoteCerrado);

    expect((await e.reabrir.ejecutar(operador, lote.id)).estado).toBe('abierto');
    expect(e.auditoria.acciones()).toEqual(['ganaderia.lotes:cerrar', 'ganaderia.lotes:reabrir']);
  });

  it('elimina un lote vacío y lo deja en la auditoría con cómo estaba', async () => {
    const lote = await e.crear.ejecutar(operador, solicitud());

    await e.eliminar.ejecutar(operador, lote.id);

    expect(await e.listar.ejecutar(operador)).toEqual([]);
    expect(e.auditoria.entradas).toEqual([
      expect.objectContaining({ recurso: 'ganaderia.lotes', registroId: lote.id, accion: 'eliminar' }),
    ]);
  });
});
