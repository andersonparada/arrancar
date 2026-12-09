import { beforeEach, describe, expect, it } from 'vitest';
import { DpiInvalido } from '../../../../core/compartido/dominio/objetos-valor/dpi.js';
import { UnidadDeTrabajoEnMemoria, operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { FaltaElApellido, FaltaElNombre, LoteDePersonasInvalido, TerceroInactivo } from '../../../dominio/errores.js';
import { TercerosEnMemoria } from '../../../pruebas/dobles-de-terceros.js';
import { NitYaRegistrado } from '../../errores.js';
import { RegistrarPersonasIndividuales, type PersonaIndividualPedida } from './registrar-personas-individuales.js';

const DPI = '1234567890101';
const NIT = '576937K';

let terceros: TercerosEnMemoria;
let caso: RegistrarPersonasIndividuales;

function persona(cambios: Partial<PersonaIndividualPedida> = {}): PersonaIndividualPedida {
  return { nombres: 'Juan Carlos', apellidos: 'Pérez', dpi: null, nit: null, ...cambios };
}

function registrar(...personas: PersonaIndividualPedida[]) {
  return caso.ejecutar(operadorDePrueba(), personas);
}

beforeEach(() => {
  terceros = new TercerosEnMemoria();
  caso = new RegistrarPersonasIndividuales({ unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(), repositorio: terceros });
});

describe('RegistrarPersonasIndividuales', () => {
  it('crea a quien llega solo con nombre y apellido, sin DPI ni NIT', async () => {
    const { personas } = await registrar(persona());
    expect(personas).toHaveLength(1);
    expect(personas[0]).toMatchObject({ creado: true, nombre: 'Juan Carlos Pérez' });
    expect(terceros.cantidad()).toBe(1);
  });

  it('responde una entrada por persona, en el mismo orden', async () => {
    const { personas } = await registrar(persona({ nombres: 'Ana' }), persona({ nombres: 'Luis' }));
    expect(personas.map((p) => p.nombre)).toEqual(['Ana Pérez', 'Luis Pérez']);
  });

  it('crea con DPI y NIT cuando los trae', async () => {
    const { personas } = await registrar(persona({ dpi: DPI, nit: NIT }));
    const tercero = await terceros.buscarPorDpi(DPI);
    expect(tercero?.id.valor).toBe(personas[0]!.terceroId);
    expect(tercero?.instantanea().nit?.valor).toBe(NIT);
  });

  it('reutiliza al tercero que ya tiene ese DPI', async () => {
    const [primera] = (await registrar(persona({ dpi: DPI }))).personas;
    const [segunda] = (await registrar(persona({ nombres: 'Otro', dpi: DPI }))).personas;
    expect(segunda).toMatchObject({ terceroId: primera!.terceroId, creado: false, nombre: 'Juan Carlos Pérez' });
    expect(terceros.cantidad()).toBe(1);
  });

  it('una persona repetida dentro del lote por DPI sale una sola vez', async () => {
    const { personas } = await registrar(persona({ dpi: DPI }), persona({ dpi: DPI }));
    expect(personas.map((p) => p.creado)).toEqual([true, false]);
    expect(personas[0]!.terceroId).toBe(personas[1]!.terceroId);
    expect(terceros.cantidad()).toBe(1);
  });

  it('sin DPI no deduplica: dos con el mismo nombre son dos personas', async () => {
    await registrar(persona(), persona());
    expect(terceros.cantidad()).toBe(2);
  });

  it('rechaza un tercero inactivo con ese DPI', async () => {
    await registrar(persona({ dpi: DPI }));
    const tercero = (await terceros.buscarPorDpi(DPI))!;
    tercero.cambiarDatos({ ...tercero.instantanea(), activo: false });
    await expect(registrar(persona({ dpi: DPI }))).rejects.toBeInstanceOf(TerceroInactivo);
  });

  it('rechaza un NIT que es de otro tercero', async () => {
    await registrar(persona({ nit: NIT }));
    await expect(registrar(persona({ dpi: DPI, nit: NIT }))).rejects.toBeInstanceOf(NitYaRegistrado);
  });

  it('exige nombres y apellido', async () => {
    await expect(registrar(persona({ nombres: ' ' }))).rejects.toBeInstanceOf(FaltaElNombre);
    await expect(registrar(persona({ apellidos: ' ' }))).rejects.toBeInstanceOf(FaltaElApellido);
  });

  it('rechaza un DPI inválido sin crear a nadie', async () => {
    await expect(registrar(persona(), persona({ dpi: '123' }))).rejects.toBeInstanceOf(DpiInvalido);
    expect(terceros.cantidad()).toBe(0);
  });

  it('rechaza un lote vacío o de más de 200', async () => {
    await expect(registrar()).rejects.toBeInstanceOf(LoteDePersonasInvalido);
    const muchas = Array.from({ length: 201 }, () => persona());
    await expect(registrar(...muchas)).rejects.toBeInstanceOf(LoteDePersonasInvalido);
    expect(terceros.cantidad()).toBe(0);
  });

  it('acepta un lote de 200', async () => {
    const { personas } = await registrar(...Array.from({ length: 200 }, () => persona()));
    expect(personas).toHaveLength(200);
  });

  it('los rechazos dicen qué persona del lote falló', async () => {
    await registrar(persona({ dpi: DPI }), persona({ nombres: 'Rosa', nit: NIT }));
    const tercero = (await terceros.buscarPorDpi(DPI))!;
    tercero.cambiarDatos({ ...tercero.instantanea(), activo: false });
    const casos = [
      registrar(persona(), persona({ nombres: 'Mario', dpi: DPI })),
      registrar(persona(), persona(), persona({ nombres: 'Elsa', nit: NIT })),
      registrar(persona(), persona({ nombres: ' ' })),
      registrar(persona({ dpi: '123' })),
    ];
    const errores = await Promise.all(casos.map((c) => c.catch((e: unknown) => e)));
    expect(errores.map((e) => (e as { detalles: unknown }).detalles)).toEqual([
      { indice: 1 },
      { indice: 2 },
      { indice: 1 },
      { indice: 0 },
    ]);
    expect((errores[0] as Error).message).toContain('Persona 2 (Mario Pérez)');
    expect(errores[0]).toBeInstanceOf(TerceroInactivo);
    expect(errores[1]).toBeInstanceOf(NitYaRegistrado);
  });
});
