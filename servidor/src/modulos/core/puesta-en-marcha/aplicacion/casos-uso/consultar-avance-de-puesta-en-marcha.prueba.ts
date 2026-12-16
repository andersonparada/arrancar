import { DatabaseError } from 'pg';
import { describe, expect, it, vi } from 'vitest';
import { UnidadDeTrabajoEnMemoria } from '../../../compartido/pruebas/dobles-compartidos.js';
import type { DefinicionPasoDePuestaEnMarcha } from '../../../modulos-sistema/definicion-paso-de-puesta-en-marcha.js';
import type { FalloDeUnPaso } from '../puertos/registro-de-fallos-de-la-guia.js';
import { ConsultarAvanceDePuestaEnMarcha, type SolicitudDeAvance } from './consultar-avance-de-puesta-en-marcha.js';

const empresa = { empresaId: 'e1', cuentaId: 'c1', usuarioId: 'u1' };

const paso = (clave: string, permisos: string[], hecho: () => Promise<boolean>): DefinicionPasoDePuestaEnMarcha => ({
  clave,
  permisos,
  hecho,
});

const solicitud = (permisos: string[], modulos = ['core']): SolicitudDeAvance => ({
  empresa,
  modulosActivos: new Set(modulos),
  permisos: new Set(permisos),
});

function armar(pasosPorModulo: Record<string, DefinicionPasoDePuestaEnMarcha[]>, ahoraEnMs?: () => number) {
  const unidadDeTrabajo = new UnidadDeTrabajoEnMemoria();
  const fallos: FalloDeUnPaso[] = [];
  const caso = new ConsultarAvanceDePuestaEnMarcha({
    catalogo: {
      deLosModulos: (activos) => [...activos].flatMap((modulo) => pasosPorModulo[modulo] ?? []),
    },
    unidadDeTrabajo,
    registro: { fallo: (datos) => fallos.push(datos) },
    ahoraEnMs,
  });
  return { caso, unidadDeTrabajo, fallos };
}

describe('consultar el avance de la puesta en marcha', () => {
  it('sin ningún permiso de los pasos responde vacío y ni abre la transacción', async () => {
    const { caso, unidadDeTrabajo } = armar({ core: [paso('core.a', ['usuarios.ver'], async () => true)] });

    expect(await caso.ejecutar(solicitud([]))).toEqual({ pasos: [] });
    expect(unidadDeTrabajo.contextos).toHaveLength(0);
  });

  it('exige todos los permisos del paso, no uno solo (S-1)', async () => {
    const { caso } = armar({
      core: [paso('core.usuarios', ['usuarios.ver', 'usuarios.crear'], async () => true)],
    });

    expect(await caso.ejecutar(solicitud(['usuarios.crear']))).toEqual({ pasos: [] });
    expect(await caso.ejecutar(solicitud(['usuarios.ver', 'usuarios.crear']))).toEqual({
      pasos: [{ clave: 'core.usuarios', hecho: true }],
    });
  });

  it('no llama al hecho de un módulo que no está activo (S-3)', async () => {
    const espia = vi.fn(async () => true);
    const { caso } = armar({ bancos: [paso('bancos.cuenta', ['usuarios.ver'], espia)] });

    expect(await caso.ejecutar(solicitud(['usuarios.ver'], ['core']))).toEqual({ pasos: [] });
    expect(espia).not.toHaveBeenCalled();
    await caso.ejecutar(solicitud(['usuarios.ver'], ['core', 'bancos']));
    expect(espia).toHaveBeenCalledOnce();
  });

  it('un paso que falla da null sin texto y los demás responden', async () => {
    const error = new Error('Failed query', {
      cause: Object.assign(new DatabaseError('select secreto', 0, 'error'), { code: '57014' }),
    });
    const { caso, fallos } = armar({
      core: [
        paso('core.malo', ['usuarios.ver'], async () => Promise.reject(error)),
        paso('core.bueno', ['usuarios.ver'], async () => false),
      ],
    });

    const respuesta = await caso.ejecutar(solicitud(['usuarios.ver']));

    expect(respuesta).toEqual({
      pasos: [
        { clave: 'core.malo', hecho: null },
        { clave: 'core.bueno', hecho: false },
      ],
    });
    expect(fallos).toEqual([{ paso: 'core.malo', empresaId: 'e1', error }]);
  });

  it('corre los pasos en serie, uno tras otro', async () => {
    const orden: string[] = [];
    const lento = (clave: string) =>
      paso(clave, ['usuarios.ver'], async () => {
        orden.push(`empieza ${clave}`);
        await new Promise((resolver) => setTimeout(resolver, 5));
        orden.push(`termina ${clave}`);
        return true;
      });
    const { caso } = armar({ core: [lento('core.a'), lento('core.b')] });

    await caso.ejecutar(solicitud(['usuarios.ver']));

    expect(orden).toEqual(['empieza core.a', 'termina core.a', 'empieza core.b', 'termina core.b']);
  });

  it('los pasos que no alcanzan a empezar dentro del presupuesto dan null', async () => {
    let ahora = 0;
    const lento = (clave: string) =>
      paso(clave, ['usuarios.ver'], async () => {
        ahora += 6_000;
        return true;
      });
    const { caso } = armar({ core: [lento('core.a'), lento('core.b')] }, () => ahora);

    const respuesta = await caso.ejecutar(solicitud(['usuarios.ver']));

    expect(respuesta.pasos).toEqual([
      { clave: 'core.a', hecho: true },
      { clave: 'core.b', hecho: null },
    ]);
  });
});
